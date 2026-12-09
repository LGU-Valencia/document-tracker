import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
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
  ) {}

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
    if (actor.role === 'TECHNICIAN') return { assignedToUserId: actor.id };
    if (actor.role === 'SUPERVISOR' && actor.section) return { category: { equals: actor.section, mode: 'insensitive' } };
    return {};
  }

  private canTouch(actor: Actor, row: any): boolean {
    if (actor.role === 'TECHNICIAN') return row.assignedToUserId === actor.id;
    if (actor.role === 'SUPERVISOR' && actor.section) return String(row.category ?? '').toLowerCase() === actor.section.toLowerCase();
    return true;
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
      isrfNo: str(body.isrfNo, 60),
      office: requireStr(body.office, 'Office', 200),
      name: requireStr(body.name, 'Name', 200),
      contactNumber: str(body.contactNumber, 60),
      requestDate: str(body.date, 20),
      tagNumber: str(body.tagNumber, 100),
      requestDetails: requireDetails ? requireStr(body.requestDetails, 'Request details', 2000) : str(body.requestDetails, 2000),
      withPowerCord: ['yes', 'no'].includes(body.withPowerCord) ? body.withPowerCord : null,
      level: ['1', '2', '3'].includes(body.level) ? body.level : null,
      serviceType: str(body.serviceType, 200),
      category: str(body.category, 200),
      equipment: str(body.equipment, 200),
    };
  }

  /** Public: the requester submits the Service Request Form. */
  async createServiceRequestPublic(body: Record<string, any>): Promise<{ ticketNo: string }> {
    const data = { ...this.serviceData(body, true), priority: 'medium' };
    const ticketNo = await this.nextRef('SR');
    try {
      await this.sr.create({ data: { ...data, ticketNo, status: 'pending' } });
    } catch {
      // Two people submitted at the same moment: draw a new random suffix once.
      const retry = await this.nextRef('SR');
      await this.sr.create({ data: { ...data, ticketNo: retry, status: 'pending' } });
      return { ticketNo: retry };
    }
    void this.notifyNewRequest('service-request', ticketNo, data.name ?? 'a requester');
    return { ticketNo };
  }

  /** Admin: "Create Request". It starts accepted because the admin entered it. */
  async createServiceRequestAdmin(body: Record<string, any>, actor: Actor) {
    const data = this.serviceData(body, true);
    const ticketNo = await this.nextRef('SR');
    const row = await this.sr.create({
      data: { ...data, ticketNo, status: 'accepted', acceptedAt: new Date(), acceptedBy: actor.name, createdByUserId: actor.id },
    });
    void this.notifyNewRequest('service-request', ticketNo, actor.name);
    return this.srRow(row);
  }

  // ---------------------------------------------------------------- service requests: admin
  async listServiceRequests(actor: Actor) {
    const rows: any[] = await this.sr.findMany({ where: this.srScope(actor), orderBy: { createdAt: 'desc' } });
    return rows.map((r) => this.srRow(r));
  }

  async serviceAction(id: string, action: string, body: Record<string, any>, actor: Actor) {
    const row = await this.sr.findUnique({ where: { id } });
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
    const now = new Date();
    let data: Record<string, unknown>;
    switch (action) {
      case 'accept':
        expect('pending');
        data = { status: 'accepted', acceptedAt: now, acceptedBy: actor.name, diagnosis: str(body.diagnosis, 2000) ?? row.diagnosis };
        if (PRIORITIES.includes(body.priority)) data.priority = body.priority;
        break;
      case 'reject':
        expect('pending', 'accepted');
        data = { status: 'rejected', rejectReason: requireStr(body.reason, 'Reason', 500), rejectedBy: actor.name };
        break;
      case 'assign':
        expect('accepted', 'assigned');
        data = {
          status: 'assigned',
          sectionName: str(body.sectionName, 200),
          assignedToUserId: str(body.technicianId, 100),
          assignedToName: requireStr(body.technicianName, 'Technician', 200),
          assignedAt: now,
          assignedBy: actor.name,
        };
        break;
      case 'start':
        expect('assigned');
        data = { status: 'in_progress', startedAt: now };
        break;
      case 'complete':
        expect('in_progress', 'assigned', 'accepted');
        data = {
          status: 'completed',
          action: requireStr(body.action, 'Action taken', 2000),
          remarks: str(body.remarks, 2000),
          resolved: bool(body.resolved),
          techName: str(body.techName, 200) ?? row.assignedToName ?? actor.name,
          accomplishedAt: now,
        };
        if (!row.startedAt) data.startedAt = now;
        break;
      case 'priority':
        if (!PRIORITIES.includes(body.priority)) throw new BadRequestException('Unknown priority.');
        data = { priority: body.priority };
        break;
      default:
        throw new BadRequestException('Unknown action.');
    }
    const updated = await this.sr.update({ where: { id }, data });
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
    const row = await this.sr.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Service request not found.');
    if (row.priority === priority) return this.srRow(row);
    const updated = await this.sr.update({ where: { id }, data: { priority } });
    void this.notifyStatusChange('service-request', updated.ticketNo, `priority ${priority}`, actor.name);
    return this.srRow(updated);
  }

  private srRow(r: any) {
    return {
      id: r.id,
      ticketNo: r.ticketNo,
      status: r.status,
      priority: r.priority,
      office: r.office,
      name: r.name,
      contactNumber: r.contactNumber,
      date: r.requestDate,
      tagNumber: r.tagNumber,
      requestDetails: r.requestDetails,
      withPowerCord: r.withPowerCord,
      level: r.level,
      serviceType: r.serviceType,
      category: r.category,
      equipment: r.equipment,
      diagnosis: r.diagnosis,
      action: r.action,
      remarks: r.remarks,
      resolved: r.resolved,
      techName: r.techName,
      sectionName: r.sectionName,
      technicianId: r.assignedToUserId,
      technicianName: r.assignedToName,
      rejectReason: r.rejectReason,
      rejectedBy: r.rejectedBy,
      createdAt: iso(r.createdAt),
      acceptedAt: iso(r.acceptedAt),
      acceptedBy: r.acceptedBy,
      assignedAt: iso(r.assignedAt),
      assignedBy: r.assignedBy,
      startedAt: iso(r.startedAt),
      accomplishedAt: iso(r.accomplishedAt),
      receivedAt: iso(r.receivedAt),
      receivedBy: r.receivedBy,
    };
  }

  // ---------------------------------------------------------------- borrow: create
  /** Public: the request letter (step 1). */
  async createBorrowRequestPublic(body: Record<string, any>): Promise<{ refNo: string }> {
    const data = {
      office: requireStr(body.office, 'Office', 200),
      name: requireStr(body.name, 'Name', 200),
      contactNumber: str(body.contactNumber, 60),
      equipmentRequested: requireStr(body.equipmentRequested, 'Equipment requested', 300),
      activity: requireStr(body.activity, 'Activity', 300),
      activityDate: dateOnly(body.activityDate),
      returnDate: dateOnly(body.returnDate),
      purpose: str(body.purpose, 1000),
    };
    const refNo = await this.nextRef('BR');
    try {
      await this.br.create({ data: { ...data, refNo, status: 'pending' } });
    } catch {
      const retry = await this.nextRef('BR');
      await this.br.create({ data: { ...data, refNo: retry, status: 'pending' } });
      return { refNo: retry };
    }
    void this.notifyNewRequest('borrow-request', refNo, data.name ?? 'a requester');
    return { refNo };
  }

  /** Public: the filled-out Borrow Slip (step 2) for an accepted request letter. */
  async submitBorrowSlipPublic(body: Record<string, any>): Promise<void> {
    const refNo = requireStr(body.refNo, 'Reference number', 60).toUpperCase();
    const row = await this.br.findUnique({ where: { refNo } });
    if (!row || !refNo.startsWith('BR-')) throw new NotFoundException('We could not find that reference number.');
    if (row.status === 'pending') throw new ConflictException('Your request letter has not been accepted by the admin yet.');
    if (row.status === 'rejected') throw new ConflictException('That request letter was rejected.');
    if (row.status !== 'accepted') throw new ConflictException('A borrow slip was already submitted for this request.');
    await this.br.update({ where: { id: row.id }, data: { ...this.slipData(body), status: 'slip_submitted', slipSubmittedAt: new Date() } });
    void this.notifyStatusChange('borrow-slip', row.refNo, 'slip_submitted', row.name ?? 'the borrower');
  }

  private slipData(body: Record<string, any>) {
    const types = Array.isArray(body.equipmentTypes)
      ? (body.equipmentTypes as unknown[]).filter((k): k is string => typeof k === 'string' && (EQUIPMENT_KEYS as readonly string[]).includes(k))
      : [];
    return {
      equipmentTypes: types,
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
    };
  }

  /** Admin: "Create Slip". The admin fills in everything, so it is ready to release. */
  async createBorrowAdmin(body: Record<string, any>, actor: Actor) {
    const quantity = Math.max(1, Math.min(999, Number.parseInt(String(body.quantity ?? '1'), 10) || 1));
    const refNo = await this.nextRef('BR');
    const row = await this.br.create({
      data: {
        refNo,
        status: 'slip_submitted',
        office: requireStr(body.office, 'Office', 200),
        name: requireStr(body.name, 'Borrower', 200),
        contactNumber: str(body.contactNumber, 60),
        equipmentRequested: requireStr(body.equipmentRequested, 'Item / equipment', 300),
        quantity,
        activity: str(body.activity, 300) ?? 'Equipment loan',
        activityDate: dateOnly(body.activityDate),
        returnDate: dateOnly(body.returnDate),
        purpose: str(body.purpose, 1000),
        ...this.slipData(body),
        borrowedBy: str(body.name, 200),
        reviewedBy: actor.name,
        reviewedAt: new Date(),
        slipSubmittedAt: new Date(),
        createdByUserId: actor.id,
      },
    });
    return this.brRow(row);
  }

  // ---------------------------------------------------------------- borrow: admin
  async listBorrow() {
    const rows: any[] = await this.br.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((r) => this.brRow(r));
  }

  async borrowAction(id: string, action: string, body: Record<string, any>, actor: Actor) {
    const row = await this.br.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Borrow request not found.');
    const expect = (...from: string[]) => {
      if (!from.includes(row.status)) {
        throw new ConflictException(`This request is already "${row.status}". It cannot be changed that way.`);
      }
    };
    const now = new Date();
    let data: Record<string, unknown>;
    switch (action) {
      case 'accept':
        expect('pending');
        data = { status: 'accepted', reviewedBy: actor.name, reviewedAt: now };
        break;
      case 'reject':
        expect('pending', 'accepted');
        data = { status: 'rejected', rejectReason: requireStr(body.reason, 'Reason', 500), reviewedBy: actor.name, reviewedAt: now };
        break;
      case 'release':
        expect('slip_submitted');
        data = { status: 'released', releasedBy: actor.name, releasedAt: now };
        break;
      case 'return':
        expect('released');
        data = { status: 'returned', returnedAt: now, returnedBy: str(body.returnedBy, 200) ?? row.returnedBy, returnedDate: isoDate(now) };
        break;
      case 'sign':
        expect('returned', 'client_signed');
        data = { status: 'completed', receivedBy: actor.name, completedAt: now };
        break;
      default:
        throw new BadRequestException('Unknown action.');
    }
    const updated = await this.br.update({ where: { id }, data });
    void this.notifyStatusChange('borrow-slip', updated.refNo, updated.status, actor.name);
    return this.brRow(updated);
  }

  /** "Overdue" is not stored: it is a released item whose return date has passed. */
  private isOverdue(r: any): boolean {
    return r.status === 'released' && !!r.returnDate && r.returnDate.getTime() < todayUtc().getTime();
  }

  private brRow(r: any) {
    return {
      id: r.id,
      refNo: r.refNo,
      status: r.status,
      overdue: this.isOverdue(r),
      office: r.office,
      name: r.name,
      contactNumber: r.contactNumber,
      equipmentRequested: r.equipmentRequested,
      quantity: r.quantity,
      activity: r.activity,
      activityDate: isoDate(r.activityDate),
      returnDate: isoDate(r.returnDate),
      purpose: r.purpose,
      reviewedBy: r.reviewedBy,
      reviewedAt: iso(r.reviewedAt),
      rejectReason: r.rejectReason,
      releasedBy: r.releasedBy,
      releasedAt: iso(r.releasedAt),
      returnedAt: iso(r.returnedAt),
      clientSignedBy: r.clientSignedBy,
      clientSignedAt: iso(r.clientSignedAt),
      receivedBy: r.receivedBy,
      completedAt: iso(r.completedAt),
      createdAt: iso(r.createdAt),
      slip: r.slipSubmittedAt
        ? {
            equipmentTypes: r.equipmentTypes ?? [], otherSpecify: r.otherSpecify, tagNumber: r.tagNumber,
            serialNumber: r.serialNumber, brand: r.brand, model: r.model, parNumber: r.parNumber,
            parAssignedTo: r.parAssignedTo, amount: r.amount, borrowedBy: r.borrowedBy,
            returnedBy: r.returnedBy, returnedDate: r.returnedDate,
          }
        : null,
    };
  }

  // ---------------------------------------------------------------- dashboard
  async stats(actor: Actor) {
    const [srs, brs]: [any[], any[]] = await Promise.all([
      this.sr.findMany({ where: this.srScope(actor), orderBy: { createdAt: 'desc' } }),
      this.br.findMany({ orderBy: { createdAt: 'desc' } }),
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
      const r = await this.sr.findUnique({ where: { ticketNo: ref } });
      if (!r) throw new NotFoundException('We could not find that reference number.');
      return {
        kind: 'service-request' as const,
        refNo: r.ticketNo,
        status: r.status,
        office: r.office ?? '',
        name: r.name ?? '',
        summary: r.requestDetails,
        rejectReason: r.rejectReason,
        remarks: r.remarks,
        handledBy: r.assignedToName,
        section: r.sectionName,
        times: {
          submitted: iso(r.createdAt), accepted: iso(r.acceptedAt), assigned: iso(r.assignedAt),
          inProgress: iso(r.startedAt), completed: iso(r.accomplishedAt), received: iso(r.receivedAt),
        },
      };
    }
    if (ref.startsWith('BR-')) {
      const r = await this.br.findUnique({ where: { refNo: ref } });
      if (!r) throw new NotFoundException('We could not find that reference number.');
      return {
        kind: 'borrow-slip' as const,
        refNo: r.refNo,
        status: r.status,
        office: r.office,
        name: r.name,
        summary: r.equipmentRequested,
        activity: r.activity,
        activityDate: isoDate(r.activityDate),
        purpose: r.purpose,
        rejectReason: r.rejectReason,
        handledBy: r.releasedBy ?? r.reviewedBy,
        times: {
          submitted: iso(r.createdAt), accepted: iso(r.reviewedAt), released: iso(r.releasedAt),
          returned: iso(r.returnedAt), clientSigned: iso(r.clientSignedAt), completed: iso(r.completedAt),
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
      data: { status: 'received', receivedAt: new Date(), receivedBy: requireStr(nameRaw, 'Name', 200) },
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
      data: { status: 'client_signed', clientSignedAt: new Date(), clientSignedBy: requireStr(nameRaw, 'Name', 200) },
    });
    return this.track(ref);
  }
}
