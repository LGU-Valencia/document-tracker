import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { TicketingOtpService } from './ticketing-otp.service';
import { borrowRequestEmail, borrowSlipEmail, serviceRequestEmail } from './ticketing-email.templates';
import {
  DEFAULT_CATEGORIES, EQUIPMENT_KEYS, PRIORITIES, bool, dateOnly, iso, isoDate, makeRef, requireStr, str, todayUtc,
} from './ticketing.util';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Who is doing an admin action (shown in the history of the request). */
export interface Actor { id: string; name: string; role?: string; section?: string | null }

export const SR_STATUSES = ['pending', 'accepted', 'assigned', 'in_progress', 'completed', 'received', 'rejected'];
export const BR_STATUSES = ['pending', 'accepted', 'slip_submitted', 'released', 'returned', 'client_signed', 'completed', 'rejected'];

@Injectable()
export class TicketingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
    private readonly otp: TicketingOtpService,
  ) {}

  private readonly logger = new Logger(TicketingService.name);

  /** Link in the confirmation emails (set FRONTEND_URL in api/.env for the real address). */
  private trackUrl(ref: string): string {
    const base = (process.env.FRONTEND_URL ?? (process.env.CORS_ORIGIN ?? '').split(',')[0] ?? '').trim() || 'http://localhost:5174';
    return `${base.replace(/\/$/, '')}/ticketing/track/${encodeURIComponent(ref)}`;
  }

  /** Confirmation email with every detail of the request. Never blocks or fails the submission. */
  private async mailConfirmation(kind: 'sr' | 'br-letter' | 'br-slip', row: any): Promise<void> {
    const to: string | null = row?.requester?.email ?? null;
    if (!to) return;
    try {
      const msg = kind === 'sr'
        ? serviceRequestEmail(to, this.srRow(row), this.trackUrl(row.ticketNo))
        : kind === 'br-letter'
          ? borrowRequestEmail(to, this.brRow(row), this.trackUrl(row.refNo))
          : borrowSlipEmail(to, this.brRow(row), this.trackUrl(row.refNo));
      await this.mail.sendTicketMail(msg);
    } catch (e) {
      this.logger.warn(`Confirmation email to ${to} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Fire-and-forget notification. Never blocks or fails the workflow. */
  private notify(userId: string | null | undefined, title: string, message: string, link = '/ticketing/dashboard'): void {
    if (!userId) return;
    void this.notifications
      .create({ userId, type: 'system', title, message, link })
      .catch(() => undefined);
  }

  /** Notify all relevant staff about a new request (system admins, office admins, supervisors). */
  private async notifyNewRequest(kind: string, refNo: string, byName: string): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', role: { in: ['SYSTEM_ADMIN', 'OFFICE_ADMIN', 'SUPERVISOR'] } },
      select: { id: true },
    });
    const title = kind === 'service-request' ? 'New service request' : 'New borrow request';
    const message = `${refNo} was submitted by ${byName}.`;
    for (const u of users) this.notify(u.id, title, message);
  }

  /** Notify all relevant staff (including technicians) that a ticket needs attention. */
  private async notifyStatusChange(kind: string, refNo: string, statusLabel: string, byName: string): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', role: { in: ['SYSTEM_ADMIN', 'OFFICE_ADMIN', 'SUPERVISOR', 'TECHNICIAN'] } },
      select: { id: true },
    });
    const title = kind === 'service-request' ? 'Service request updated' : 'Borrow request updated';
    const message = `${refNo} is now "${statusLabel}" (by ${byName}).`;
    for (const u of users) this.notify(u.id, title, message);
  }

  private get sr(): any { return (this.prisma as any).ticketServiceRequest; }
  private get br(): any { return (this.prisma as any).ticketBorrowRequest; }

  /** Related tables that are joined back together so the API answers look exactly like before. */
  private readonly SR_INCLUDE = {
    requester: true, detail: true, resolution: true, assignment: true, events: { orderBy: { at: 'asc' } },
  };
  private readonly BR_INCLUDE = {
    requester: true, slip: true, equipmentTypes: true, events: { orderBy: { at: 'asc' } },
  };

  /** Name of the logged-in DMS user, recorded on every admin action. */
  async actor(user: { id: string; role?: string; username: string | null; email: string | null; employee?: { id: string } | null }): Promise<Actor> {
    let name = user.username ?? user.email ?? 'Admin';
    if (user.employee?.id) {
      const e = await (this.prisma as any).employee.findUnique({
        where: { id: user.employee.id },
        select: { firstName: true, lastName: true },
      });
      const full = `${e?.firstName ?? ''} ${e?.lastName ?? ''}`.trim();
      if (full) name = full;
    }
    let section: string | null = null;
    if (user.role === 'SUPERVISOR' || user.role === 'TECHNICIAN') {
      const u = await (this.prisma as any).user.findUnique({ where: { id: user.id }, select: { ticketSection: true } });
      section = u?.ticketSection ?? null;
    }
    return { id: user.id, name, role: user.role, section };
  }

  /** What this person may see: a Supervisor only the requests of the own section, a Technician only the assigned ones. */
  private srScope(actor: Actor): Record<string, unknown> {
    if (actor.role === 'TECHNICIAN') return { assignment: { is: { assignedToUserId: actor.id } } };
    if (actor.role === 'SUPERVISOR' && actor.section) {
      return { detail: { is: { category: { equals: actor.section, mode: 'insensitive' } } } };
    }
    return {};
  }

  private canTouch(actor: Actor, row: any): boolean {
    if (actor.role === 'TECHNICIAN') return row.assignment?.assignedToUserId === actor.id;
    if (actor.role === 'SUPERVISOR' && actor.section) {
      return String(row.detail?.category ?? '').toLowerCase() === actor.section.toLowerCase();
    }
    return true;
  }

  /** The newest history entry of one of these types (accepted, assigned, released ...). */
  private lastEvent(r: any, ...types: string[]): any | null {
    const list: any[] = (r.events ?? []).filter((e: any) => types.includes(e.type));
    return list.length ? list[list.length - 1] : null;
  }

  // ---------------------------------------------------------------- lookups (public)
  async offices(): Promise<{ id: string; name: string }[]> {
    const rows = await (this.prisma as any).office.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
    return rows;
  }

  categories(): { id: string; name: string }[] {
    return DEFAULT_CATEGORIES.map((name) => ({ id: name, name }));
  }

  // ---------------------------------------------------------------- reference numbers
  private async nextRef(kind: 'SR' | 'BR'): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `${kind}-${year}-`;
    const model = kind === 'SR' ? this.sr : this.br;
    const field = kind === 'SR' ? 'ticketNo' : 'refNo';
    const count: number = await model.count({ where: { [field]: { startsWith: prefix } } });
    return makeRef(kind, year, count + 1);
  }

  // ---------------------------------------------------------------- service requests: create
  private serviceData(body: Record<string, any>, requireDetails: boolean) {
    const priority = PRIORITIES.includes(body.priority) ? body.priority : 'medium';
    return {
      priority,
      requester: {
        office: requireStr(body.office, 'Office', 200),
        name: requireStr(body.name, 'Name', 200),
        contactNumber: str(body.contactNumber, 60),
      },
      detail: {
        isrfNo: str(body.isrfNo, 60),
        requestDate: str(body.date, 20),
        tagNumber: str(body.tagNumber, 100),
        requestDetails: requireDetails ? requireStr(body.requestDetails, 'Request details', 2000) : str(body.requestDetails, 2000),
        withPowerCord: ['yes', 'no'].includes(body.withPowerCord) ? body.withPowerCord : null,
        level: ['1', '2', '3'].includes(body.level) ? body.level : null,
        serviceType: str(body.serviceType, 200),
        category: str(body.category, 200),
        equipment: str(body.equipment, 200),
      },
    };
  }

  private createSr(ticketNo: string, status: string, d: { priority: string; requester: Record<string, unknown>; detail: Record<string, unknown> }, extra: Record<string, unknown> = {}) {
    return this.sr.create({
      data: {
        ticketNo, status, priority: d.priority, ...extra,
        requester: { create: d.requester },
        detail: { create: d.detail },
      },
      include: this.SR_INCLUDE,
    });
  }

  /** Public: the requester submits the Service Request Form. */
  async createServiceRequestPublic(body: Record<string, any>): Promise<{ ticketNo: string }> {
    const { email, consentAt } = await this.otp.assertVerified(body.email, body.emailToken);
    const base = this.serviceData(body, true);
    const data = { ...base, priority: 'medium', requester: { ...base.requester, email, privacyConsentAt: consentAt } };
    const ticketNo = await this.nextRef('SR');
    let row: any;
    try {
      row = await this.createSr(ticketNo, 'pending', data);
    } catch {
      // Two people submitted at the same moment: draw a new random suffix once.
      const retry = await this.nextRef('SR');
      row = await this.createSr(retry, 'pending', data);
      void this.mailConfirmation('sr', row);
      return { ticketNo: retry };
    }
    void this.mailConfirmation('sr', row);
    void this.notifyNewRequest('service-request', ticketNo, (data.requester.name as string) ?? 'a requester');
    return { ticketNo };
  }

  /** Admin: "Create Request". It starts accepted because the admin entered it. */
  async createServiceRequestAdmin(body: Record<string, any>, actor: Actor) {
    const data = this.serviceData(body, true);
    const ticketNo = await this.nextRef('SR');
    const row = await this.createSr(ticketNo, 'accepted', data, {
      createdByUserId: actor.id,
      events: { create: [{ type: 'accepted', actorName: actor.name }] },
    });
    void this.notifyNewRequest('service-request', ticketNo, actor.name);
    return this.srRow(row);
  }

  // ---------------------------------------------------------------- service requests: admin
  async listServiceRequests(actor: Actor) {
    const rows: any[] = await this.sr.findMany({
      where: this.srScope(actor), orderBy: { createdAt: 'desc' }, include: this.SR_INCLUDE,
    });
    return rows.map((r) => this.srRow(r));
  }

  async serviceAction(id: string, action: string, body: Record<string, any>, actor: Actor) {
    const row = await this.sr.findUnique({ where: { id }, include: this.SR_INCLUDE });
    if (!row) throw new NotFoundException('Service request not found.');
    if (!this.canTouch(actor, row)) {
      throw new ForbiddenException(
        actor.role === 'TECHNICIAN' ? 'This request is not assigned to you.' : 'This request belongs to another section.',
      );
    }
    const expect = (...from: string[]) => {
      if (!from.includes(row.status)) {
        throw new ConflictException(`This request is already "${row.status}". It cannot be changed that way.`);
      }
    };
    const data: Record<string, any> = {};
    const events: Record<string, unknown>[] = [];
    let resolution: Record<string, unknown> | null = null;
    let assignment: Record<string, unknown> | null = null;
    switch (action) {
      case 'accept': {
        expect('pending');
        data.status = 'accepted';
        events.push({ type: 'accepted', actorName: actor.name });
        const diagnosis = str(body.diagnosis, 2000);
        if (diagnosis) resolution = { diagnosis };
        if (PRIORITIES.includes(body.priority)) data.priority = body.priority;
        break;
      }
      case 'reject':
        expect('pending', 'accepted');
        data.status = 'rejected';
        events.push({ type: 'rejected', actorName: actor.name, note: requireStr(body.reason, 'Reason', 500) });
        break;
      case 'assign': {
        expect('accepted', 'assigned');
        const technicianName = requireStr(body.technicianName, 'Technician', 200);
        const wantedId = str(body.technicianId, 100);
        const user = wantedId ? await (this.prisma as any).user.findUnique({ where: { id: wantedId }, select: { id: true } }) : null;
        data.status = 'assigned';
        assignment = { sectionName: str(body.sectionName, 200), assignedToUserId: user?.id ?? null, assignedToName: technicianName };
        events.push({ type: 'assigned', actorName: actor.name });
        break;
      }
      case 'start':
        expect('assigned');
        data.status = 'in_progress';
        events.push({ type: 'started' });
        break;
      case 'complete':
        expect('in_progress', 'assigned', 'accepted');
        data.status = 'completed';
        resolution = {
          action: requireStr(body.action, 'Action taken', 2000),
          remarks: str(body.remarks, 2000),
          resolved: bool(body.resolved),
          techName: str(body.techName, 200) ?? row.assignment?.assignedToName ?? actor.name,
        };
        if (!this.lastEvent(row, 'started')) events.push({ type: 'started' });
        events.push({ type: 'completed' });
        break;
      case 'priority':
        if (!PRIORITIES.includes(body.priority)) throw new BadRequestException('Unknown priority.');
        data.priority = body.priority;
        break;
      default:
        throw new BadRequestException('Unknown action.');
    }
    if (resolution) data.resolution = { upsert: { create: resolution, update: resolution } };
    if (assignment) data.assignment = { upsert: { create: assignment, update: assignment } };
    if (events.length) data.events = { create: events };
    const updated = await this.sr.update({ where: { id }, data, include: this.SR_INCLUDE });
    void this.notifyStatusChange('service-request', updated.ticketNo, updated.status, actor.name);
    return this.srRow(updated);
  }

  /**
   * Authorized staff change a ticket's priority (dedicated endpoint guarded by
   * the ticketing.priority.manage permission). The public requester can never
   * reach this method.
   */
  async setServicePriority(id: string, priorityRaw: unknown, actor: Actor) {
    const priority = str(priorityRaw, 20);
    if (!priority || !PRIORITIES.includes(priority as (typeof PRIORITIES)[number])) {
      throw new BadRequestException('Priority must be one of low, medium, high, urgent.');
    }
    const row = await this.sr.findUnique({ where: { id }, include: this.SR_INCLUDE });
    if (!row) throw new NotFoundException('Service request not found.');
    if (row.priority === priority) return this.srRow(row);
    const updated = await this.sr.update({ where: { id }, data: { priority }, include: this.SR_INCLUDE });
    void this.notifyStatusChange('service-request', updated.ticketNo, `priority ${priority}`, actor.name);
    return this.srRow(updated);
  }

  /** Joins the small tables back into the one flat object the website and MCP server already expect. */
  private srRow(r: any) {
    const rq = r.requester ?? {};
    const d = r.detail ?? {};
    const res = r.resolution ?? {};
    const a = r.assignment ?? {};
    const accepted = this.lastEvent(r, 'accepted');
    const rejected = this.lastEvent(r, 'rejected');
    const assigned = this.lastEvent(r, 'assigned');
    const started = this.lastEvent(r, 'started');
    const completed = this.lastEvent(r, 'completed');
    const received = this.lastEvent(r, 'received');
    const mins = (from: unknown, to: unknown): number | null => {
      if (!from || !to) return null;
      const ms = new Date(to as string).getTime() - new Date(from as string).getTime();
      return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 60000) : null;
    };
    return {
      id: r.id,
      ticketNo: r.ticketNo,
      status: r.status,
      priority: r.priority,
      office: rq.office ?? null,
      name: rq.name ?? null,
      contactNumber: rq.contactNumber ?? null,
      date: d.requestDate ?? null,
      tagNumber: d.tagNumber ?? null,
      requestDetails: d.requestDetails ?? null,
      withPowerCord: d.withPowerCord ?? null,
      level: d.level ?? null,
      serviceType: d.serviceType ?? null,
      category: d.category ?? null,
      equipment: d.equipment ?? null,
      diagnosis: res.diagnosis ?? null,
      action: res.action ?? null,
      remarks: res.remarks ?? null,
      resolved: res.resolved ?? false,
      techName: res.techName ?? null,
      sectionName: a.sectionName ?? null,
      technicianId: a.assignedToUserId ?? null,
      technicianName: a.assignedToName ?? null,
      rejectReason: rejected?.note ?? null,
      rejectedBy: rejected?.actorName ?? null,
      createdAt: iso(r.createdAt),
      acceptedAt: iso(accepted?.at),
      acceptedBy: accepted?.actorName ?? null,
      assignedAt: iso(assigned?.at),
      assignedBy: assigned?.actorName ?? null,
      startedAt: iso(started?.at),
      accomplishedAt: iso(completed?.at),
      receivedAt: iso(received?.at),
      receivedBy: received?.actorName ?? null,
      // Minutes between the recorded steps (null until both steps exist).
      waitingMinutes: mins(r.createdAt, started?.at),
      workingMinutes: mins(started?.at, completed?.at),
      totalMinutes: mins(r.createdAt, completed?.at),
    };
  }

  // ---------------------------------------------------------------- borrow: create
  /** Public: the request letter (step 1). */
  async createBorrowRequestPublic(body: Record<string, any>): Promise<{ refNo: string }> {
    const { email, consentAt } = await this.otp.assertVerified(body.email, body.emailToken);
    const data = {
      equipmentRequested: requireStr(body.equipmentRequested, 'Equipment requested', 300),
      activity: requireStr(body.activity, 'Activity', 300),
      activityDate: dateOnly(body.activityDate),
      returnDate: dateOnly(body.returnDate),
      purpose: str(body.purpose, 1000),
      requester: {
        create: {
          office: requireStr(body.office, 'Office', 200),
          name: requireStr(body.name, 'Name', 200),
          contactNumber: str(body.contactNumber, 60),
          email,
          privacyConsentAt: consentAt,
        },
      },
    };
    const refNo = await this.nextRef('BR');
    let row: any;
    try {
      row = await this.br.create({ data: { ...data, refNo, status: 'pending' }, include: this.BR_INCLUDE });
    } catch {
      const retry = await this.nextRef('BR');
      row = await this.br.create({ data: { ...data, refNo: retry, status: 'pending' }, include: this.BR_INCLUDE });
      void this.mailConfirmation('br-letter', row);
      return { refNo: retry };
    }
    void this.mailConfirmation('br-letter', row);
    void this.notifyNewRequest('borrow-request', refNo, data.requester.create.name);
    return { refNo };
  }

  /** Public: the filled-out Borrow Slip (step 2) for an accepted request letter. */
  async submitBorrowSlipPublic(body: Record<string, any>): Promise<void> {
    const refNo = requireStr(body.refNo, 'Reference number', 60).toUpperCase();
    const row = await this.br.findUnique({ where: { refNo }, include: { requester: true } });
    if (!row || !refNo.startsWith('BR-')) throw new NotFoundException('We could not find that reference number.');
    if (row.status === 'pending') throw new ConflictException('Your request letter has not been accepted by the admin yet.');
    if (row.status === 'rejected') throw new ConflictException('That request letter was rejected.');
    if (row.status !== 'accepted') throw new ConflictException('A borrow slip was already submitted for this request.');
    const { types, slip } = this.slipData(body);
    const updated = await this.br.update({
      where: { id: row.id },
      data: {
        status: 'slip_submitted',
        slip: { create: { ...slip, submittedAt: new Date() } },
        equipmentTypes: { create: types.map((key) => ({ key })) },
      },
      include: this.BR_INCLUDE,
    });
    void this.mailConfirmation('br-slip', updated);
    void this.notifyStatusChange('borrow-slip', row.refNo, 'slip_submitted', row.requester?.name ?? 'the borrower');
  }

  private slipData(body: Record<string, any>) {
    const types = Array.isArray(body.equipmentTypes)
      ? Array.from(new Set((body.equipmentTypes as unknown[]).filter((k): k is string => typeof k === 'string' && (EQUIPMENT_KEYS as readonly string[]).includes(k))))
      : [];
    return {
      types,
      slip: {
        otherSpecify: types.includes('other') ? str(body.otherSpecify, 200) : null,
        tagNumber: str(body.tagNumber, 100),
        serialNumber: str(body.serialNumber, 100),
        brand: str(body.brand, 100),
        model: str(body.model, 100),
        parNumber: str(body.parNumber, 100),
        parAssignedTo: str(body.parAssignedTo, 200),
        amount: str(body.amount, 60),
        borrowedBy: str(body.borrowedBy, 200),
        returnedBy: str(body.returnedBy, 200),
        returnedDate: str(body.returnedDate, 20),
      },
    };
  }

  /** Admin: "Create Slip". The admin fills in everything, so it is ready to release. */
  async createBorrowAdmin(body: Record<string, any>, actor: Actor) {
    const quantity = Math.max(1, Math.min(999, Number.parseInt(String(body.quantity ?? '1'), 10) || 1));
    const refNo = await this.nextRef('BR');
    const { types, slip } = this.slipData(body);
    const row = await this.br.create({
      data: {
        refNo,
        status: 'slip_submitted',
        equipmentRequested: requireStr(body.equipmentRequested, 'Item / equipment', 300),
        quantity,
        activity: str(body.activity, 300) ?? 'Equipment loan',
        activityDate: dateOnly(body.activityDate),
        returnDate: dateOnly(body.returnDate),
        purpose: str(body.purpose, 1000),
        createdByUserId: actor.id,
        requester: {
          create: {
            office: requireStr(body.office, 'Office', 200),
            name: requireStr(body.name, 'Borrower', 200),
            contactNumber: str(body.contactNumber, 60),
          },
        },
        slip: { create: { ...slip, borrowedBy: str(body.name, 200), submittedAt: new Date() } },
        equipmentTypes: { create: types.map((key) => ({ key })) },
        events: { create: [{ type: 'accepted', actorName: actor.name }] },
      },
      include: this.BR_INCLUDE,
    });
    return this.brRow(row);
  }

  // ---------------------------------------------------------------- borrow: admin
  async listBorrow() {
    const rows: any[] = await this.br.findMany({ orderBy: { createdAt: 'desc' }, include: this.BR_INCLUDE });
    return rows.map((r) => this.brRow(r));
  }

  async borrowAction(id: string, action: string, body: Record<string, any>, actor: Actor) {
    const row = await this.br.findUnique({ where: { id }, include: this.BR_INCLUDE });
    if (!row) throw new NotFoundException('Borrow request not found.');
    const expect = (...from: string[]) => {
      if (!from.includes(row.status)) {
        throw new ConflictException(`This request is already "${row.status}". It cannot be changed that way.`);
      }
    };
    const now = new Date();
    const data: Record<string, any> = {};
    switch (action) {
      case 'accept':
        expect('pending');
        data.status = 'accepted';
        data.events = { create: [{ type: 'accepted', actorName: actor.name }] };
        break;
      case 'reject':
        expect('pending', 'accepted');
        data.status = 'rejected';
        data.events = { create: [{ type: 'rejected', actorName: actor.name, note: requireStr(body.reason, 'Reason', 500) }] };
        break;
      case 'release':
        expect('slip_submitted');
        data.status = 'released';
        data.events = { create: [{ type: 'released', actorName: actor.name }] };
        break;
      case 'return': {
        expect('released');
        const returnedBy = str(body.returnedBy, 200) ?? row.slip?.returnedBy ?? null;
        data.status = 'returned';
        data.events = { create: [{ type: 'returned', actorName: returnedBy }] };
        if (row.slip) data.slip = { update: { returnedBy, returnedDate: isoDate(now) } };
        break;
      }
      case 'sign':
        expect('returned', 'client_signed');
        data.status = 'completed';
        data.events = { create: [{ type: 'completed', actorName: actor.name }] };
        break;
      default:
        throw new BadRequestException('Unknown action.');
    }
    const updated = await this.br.update({ where: { id }, data, include: this.BR_INCLUDE });
    void this.notifyStatusChange('borrow-slip', updated.refNo, updated.status, actor.name);
    return this.brRow(updated);
  }

  /** "Overdue" is not stored: it is a released item whose return date has passed. */
  private isOverdue(r: any): boolean {
    return r.status === 'released' && !!r.returnDate && r.returnDate.getTime() < todayUtc().getTime();
  }

  private brRow(r: any) {
    const rq = r.requester ?? {};
    const reviewed = this.lastEvent(r, 'accepted', 'rejected');
    const rejected = this.lastEvent(r, 'rejected');
    const released = this.lastEvent(r, 'released');
    const returned = this.lastEvent(r, 'returned');
    const signed = this.lastEvent(r, 'client_signed');
    const completed = this.lastEvent(r, 'completed');
    const s = r.slip;
    const types: string[] = (r.equipmentTypes ?? [])
      .map((t: any) => t.key as string)
      .sort((a: string, b: string) => (EQUIPMENT_KEYS as readonly string[]).indexOf(a) - (EQUIPMENT_KEYS as readonly string[]).indexOf(b));
    return {
      id: r.id,
      refNo: r.refNo,
      status: r.status,
      overdue: this.isOverdue(r),
      office: rq.office,
      name: rq.name,
      contactNumber: rq.contactNumber ?? null,
      equipmentRequested: r.equipmentRequested,
      quantity: r.quantity,
      activity: r.activity,
      activityDate: isoDate(r.activityDate),
      returnDate: isoDate(r.returnDate),
      purpose: r.purpose,
      reviewedBy: reviewed?.actorName ?? null,
      reviewedAt: iso(reviewed?.at),
      rejectReason: rejected?.note ?? null,
      releasedBy: released?.actorName ?? null,
      releasedAt: iso(released?.at),
      returnedAt: iso(returned?.at),
      clientSignedBy: signed?.actorName ?? null,
      clientSignedAt: iso(signed?.at),
      receivedBy: completed?.actorName ?? null,
      completedAt: iso(completed?.at),
      createdAt: iso(r.createdAt),
      slip: s
        ? {
            equipmentTypes: types, otherSpecify: s.otherSpecify, tagNumber: s.tagNumber,
            serialNumber: s.serialNumber, brand: s.brand, model: s.model, parNumber: s.parNumber,
            parAssignedTo: s.parAssignedTo, amount: s.amount, borrowedBy: s.borrowedBy,
            returnedBy: s.returnedBy, returnedDate: s.returnedDate,
          }
        : null,
    };
  }

  // ---------------------------------------------------------------- dashboard
  async stats(actor: Actor) {
    const [srs, brs]: [any[], any[]] = await Promise.all([
      this.sr.findMany({ where: this.srScope(actor), orderBy: { createdAt: 'desc' }, include: this.SR_INCLUDE }),
      this.br.findMany({ orderBy: { createdAt: 'desc' }, include: this.BR_INCLUDE }),
    ]);
    const srCount = (...s: string[]) => srs.filter((r) => s.includes(r.status)).length;
    const borrowed = brs.filter((r) => r.status === 'released' && !this.isOverdue(r)).length;
    const overdue = brs.filter((r) => this.isOverdue(r)).length;
    return {
      serviceRequests: {
        total: srs.length,
        pending: srCount('pending'),
        inProgress: srCount('accepted', 'assigned', 'in_progress'),
        completed: srCount('completed', 'received'),
        rejected: srCount('rejected'),
      },
      borrowSlips: {
        total: brs.length,
        pending: brs.filter((r) => ['pending', 'accepted', 'slip_submitted'].includes(r.status)).length,
        borrowed,
        overdue,
        returned: brs.filter((r) => ['returned', 'client_signed', 'completed'].includes(r.status)).length,
        active: borrowed + overdue,
      },
      recent: srs.slice(0, 5).map((r) => this.srRow(r)),
      recentBorrow: brs.slice(0, 5).map((r) => this.brRow(r)),
    };
  }

  /** Staff to assign a request to: the active DMS accounts. */
  async technicians(actor: Actor): Promise<{ id: string; name: string; office: string | null }[]> {
    const db = this.prisma as any;
    const techWhere: Record<string, unknown> = { status: 'ACTIVE', role: 'TECHNICIAN' };
    if (actor.role === 'SUPERVISOR' && actor.section) techWhere.ticketSection = { equals: actor.section, mode: 'insensitive' };
    const techs = await db.user.count({ where: techWhere });
    const users: any[] = await db.user.findMany({
      where: techs > 0 ? techWhere : { status: 'ACTIVE' },
      select: { id: true, employee: { select: { firstName: true, lastName: true, office: { select: { name: true } } } } },
    });
    return users
      .map((u) => ({
        id: u.id,
        name: `${u.employee?.firstName ?? ''} ${u.employee?.lastName ?? ''}`.trim(),
        office: u.employee?.office?.name ?? null,
      }))
      .filter((u) => u.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // ---------------------------------------------------------------- public: track
  async track(refRaw: string) {
    const ref = refRaw.trim().toUpperCase();
    if (ref.startsWith('SR-')) {
      const r = await this.sr.findUnique({ where: { ticketNo: ref }, include: this.SR_INCLUDE });
      if (!r) throw new NotFoundException('We could not find that reference number.');
      const f = this.srRow(r);
      return {
        kind: 'service-request' as const,
        refNo: r.ticketNo,
        status: r.status,
        office: f.office ?? '',
        name: f.name ?? '',
        summary: f.requestDetails,
        rejectReason: f.rejectReason,
        remarks: f.remarks,
        handledBy: f.technicianName,
        section: f.sectionName,
        times: {
          submitted: f.createdAt, accepted: f.acceptedAt, assigned: f.assignedAt,
          inProgress: f.startedAt, completed: f.accomplishedAt, received: f.receivedAt,
        },
        resolution: { waitingMinutes: f.waitingMinutes, workingMinutes: f.workingMinutes, totalMinutes: f.totalMinutes },
      };
    }
    if (ref.startsWith('BR-')) {
      const r = await this.br.findUnique({ where: { refNo: ref }, include: this.BR_INCLUDE });
      if (!r) throw new NotFoundException('We could not find that reference number.');
      const f = this.brRow(r);
      return {
        kind: 'borrow-slip' as const,
        refNo: r.refNo,
        status: r.status,
        office: f.office,
        name: f.name,
        summary: r.equipmentRequested,
        activity: r.activity,
        activityDate: f.activityDate,
        purpose: r.purpose,
        rejectReason: f.rejectReason,
        handledBy: f.releasedBy ?? f.reviewedBy,
        times: {
          submitted: f.createdAt, accepted: f.reviewedAt, released: f.releasedAt,
          returned: f.returnedAt, clientSigned: f.clientSignedAt, completed: f.completedAt,
        },
      };
    }
    throw new BadRequestException('Reference numbers start with SR- or BR-.');
  }

  /** Public: the client confirms the finished service request was received. */
  async confirmReceived(refRaw: string, nameRaw: unknown) {
    const ref = refRaw.trim().toUpperCase();
    const r = await this.sr.findUnique({ where: { ticketNo: ref } });
    if (!r) throw new NotFoundException('We could not find that reference number.');
    if (r.status !== 'completed') throw new ConflictException('This request is not ready to be confirmed yet.');
    await this.sr.update({
      where: { id: r.id },
      data: { status: 'received', events: { create: [{ type: 'received', actorName: requireStr(nameRaw, 'Name', 200) }] } },
    });
    return this.track(ref);
  }

  /** Public: the client signs the receiving section of the returned Borrow Slip. */
  async signReceiving(refRaw: string, nameRaw: unknown) {
    const ref = refRaw.trim().toUpperCase();
    const r = await this.br.findUnique({ where: { refNo: ref } });
    if (!r) throw new NotFoundException('We could not find that reference number.');
    if (r.status !== 'returned') throw new ConflictException('The item has not been returned yet.');
    await this.br.update({
      where: { id: r.id },
      data: { status: 'client_signed', events: { create: [{ type: 'client_signed', actorName: requireStr(nameRaw, 'Name', 200) }] } },
    });
    return this.track(ref);
  }
}
