import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { TicketingService } from './ticketing.service';
import { TicketingOtpService } from './ticketing-otp.service';

/**
 * Requester pages of the ticketing (no login): Service Request Form, Request Letter,
 * Borrow Slip and Track Request. Admin work is in TicketingController.
 */
@Public()
@Throttle({ default: { limit: 60, ttl: 60_000 } })
@Controller('ticketing/public')
export class TicketingPublicController {
  constructor(
    private readonly ticketing: TicketingService,
    private readonly otp: TicketingOtpService,
  ) {}

  @Get('offices')
  offices() {
    return this.ticketing.offices();
  }

  @Get('categories')
  categories() {
    return this.ticketing.categories();
  }

  /** "Login with email" step 1: mail a six-digit code. */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('email/send-code')
  @HttpCode(HttpStatus.OK)
  sendEmailCode(@Body() body: Record<string, unknown>) {
    return this.otp.sendCode(body?.email, body?.consent);
  }

  /** "Login with email" step 2: check the code, get a short-lived token for the forms. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('email/verify')
  @HttpCode(HttpStatus.OK)
  verifyEmailCode(@Body() body: Record<string, unknown>) {
    return this.otp.verifyCode(body?.email, body?.code);
  }

  @Post('service-requests')
  @HttpCode(HttpStatus.CREATED)
  createServiceRequest(@Body() body: Record<string, unknown>) {
    return this.ticketing.createServiceRequestPublic(body);
  }

  @Post('borrow-requests')
  @HttpCode(HttpStatus.CREATED)
  createBorrowRequest(@Body() body: Record<string, unknown>) {
    return this.ticketing.createBorrowRequestPublic(body);
  }

  @Post('borrow-slips')
  @HttpCode(HttpStatus.CREATED)
  async submitBorrowSlip(@Body() body: Record<string, unknown>) {
    await this.ticketing.submitBorrowSlipPublic(body);
    return { ok: true };
  }

  @Get('track/:ref')
  track(@Param('ref') ref: string) {
    return this.ticketing.track(ref);
  }

  @Post('track/:ref/received')
  @HttpCode(HttpStatus.OK)
  received(@Param('ref') ref: string, @Body() body: { name?: unknown }) {
    return this.ticketing.confirmReceived(ref, body?.name);
  }

  @Post('track/:ref/sign-receiving')
  @HttpCode(HttpStatus.OK)
  signReceiving(@Param('ref') ref: string, @Body() body: { name?: unknown }) {
    return this.ticketing.signReceiving(ref, body?.name);
  }
}
