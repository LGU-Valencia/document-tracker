import {
  BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, Logger, ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

/* eslint-disable @typescript-eslint/no-explicit-any */

const CODE_TTL_MIN = 10;
const RESEND_AFTER_SEC = 60;
const MAX_ATTEMPTS = 5;
const TOKEN_TTL_MIN = 60;

/** "Login with email" for the public ticket forms: a six-digit code is mailed, a short-lived token proves it. */
@Injectable()
export class TicketingOtpService {
  private readonly logger = new Logger(TicketingOtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  private get db(): any { return (this.prisma as any).ticketEmailOtp; }

  /** Lower-cased, trimmed, validated email address. */
  static normalize(raw: unknown): string {
    const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (!v || v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      throw new BadRequestException('Enter a valid email address.');
    }
    return v;
  }

  private hash(value: string): string {
    const pepper = process.env.JWT_ACCESS_SECRET ?? process.env.JWT_SECRET ?? 'ticketing-email-otp';
    return createHash('sha256').update(`${value}|${pepper}`).digest('hex');
  }

  private same(a: string, b: string): boolean {
    const x = Buffer.from(a); const y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  }

  async sendCode(emailRaw: unknown, consent?: unknown): Promise<{ email: string; expiresInMinutes: number; resendAfterSeconds: number }> {
    const email = TicketingOtpService.normalize(emailRaw);
    if (consent !== true) throw new BadRequestException('Please agree to the Privacy Notice to continue.');
    const now = new Date();
    const existing = await this.db.findUnique({ where: { email } });
    if (existing) {
      const wait = RESEND_AFTER_SEC - Math.floor((now.getTime() - existing.lastSentAt.getTime()) / 1000);
      if (wait > 0) {
        throw new HttpException(`Please wait ${wait} seconds before requesting another code.`, HttpStatus.TOO_MANY_REQUESTS);
      }
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const data = {
      codeHash: this.hash(`${email}:${code}`),
      expiresAt: new Date(now.getTime() + CODE_TTL_MIN * 60_000),
      lastSentAt: now,
      consentAt: now,
      attempts: 0,
      tokenHash: null,
      tokenExpiresAt: null,
    };
    await this.db.upsert({ where: { email }, update: data, create: { email, ...data } });
    try {
      await this.mail.sendTicketMail({
        to: email,
        subject: 'Your ICT/ITSD ticketing verification code',
        text: [
          'Your verification code for the City Government of Valencia ICT/ITSD ticketing is:',
          '',
          code,
          '',
          `It expires in ${CODE_TTL_MIN} minutes. If you did not ask for it, you can ignore this email.`,
        ].join('\n'),
        html:
          '<div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:520px;margin:0 auto;">' +
          '<h2 style="color:#1d4ed8;margin:0 0 12px;">Verify your email</h2>' +
          '<p style="margin:0 0 16px;">Use this code to continue with your ICT/ITSD request.</p>' +
          `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:20px;text-align:center;margin:0 0 16px;"><span style="font-size:32px;font-weight:700;letter-spacing:10px;">${code}</span></div>` +
          `<p style="margin:0 0 8px;">It expires in <strong>${CODE_TTL_MIN} minutes</strong>.</p>` +
          '<p style="color:#64748b;font-size:12px;margin-top:24px;">If you did not ask for this code, ignore this email.</p></div>',
      });
    } catch (e) {
      this.logger.error(`Could not send the verification email: ${e instanceof Error ? e.message : String(e)}`);
      await this.db.deleteMany({ where: { email } });
      throw new ServiceUnavailableException('We could not send the email right now. Please try again later.');
    }
    return { email, expiresInMinutes: CODE_TTL_MIN, resendAfterSeconds: RESEND_AFTER_SEC };
  }

  async verifyCode(emailRaw: unknown, codeRaw: unknown): Promise<{ email: string; token: string; expiresAt: string }> {
    const email = TicketingOtpService.normalize(emailRaw);
    const code = typeof codeRaw === 'string' ? codeRaw.replace(/\s+/g, '') : '';
    if (!/^\d{6}$/.test(code)) throw new BadRequestException('Enter the 6-digit code.');
    const row = await this.db.findUnique({ where: { email } });
    if (!row || !row.codeHash || row.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('That code is invalid or expired. Please request a new one.');
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException('Too many wrong attempts. Please request a new code.');
    }
    if (!this.same(this.hash(`${email}:${code}`), row.codeHash)) {
      await this.db.update({ where: { email }, data: { attempts: { increment: 1 } } });
      throw new BadRequestException('Incorrect code. Please try again.');
    }
    const token = randomBytes(24).toString('hex');
    const tokenExpiresAt = new Date(Date.now() + TOKEN_TTL_MIN * 60_000);
    await this.db.update({
      where: { email },
      data: { codeHash: '', attempts: 0, tokenHash: this.hash(`${email}:${token}`), tokenExpiresAt },
    });
    return { email, token, expiresAt: tokenExpiresAt.toISOString() };
  }

  /** Throws unless this email + token pair was verified recently. Returns the normalized email and when the client agreed to the Privacy Notice. */
  async assertVerified(emailRaw: unknown, tokenRaw: unknown): Promise<{ email: string; consentAt: Date | null }> {
    let email: string;
    try { email = TicketingOtpService.normalize(emailRaw); } catch { throw new ForbiddenException('Please verify your email first.'); }
    const token = typeof tokenRaw === 'string' ? tokenRaw : '';
    const row = token ? await this.db.findUnique({ where: { email } }) : null;
    if (
      !row || !row.tokenHash || !row.tokenExpiresAt || row.tokenExpiresAt.getTime() < Date.now() ||
      !this.same(this.hash(`${email}:${token}`), row.tokenHash)
    ) {
      throw new ForbiddenException('Your email verification expired. Please verify your email again.');
    }
    return { email, consentAt: row.consentAt ?? null };
  }
}
