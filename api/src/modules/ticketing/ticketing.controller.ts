import { Body, Controller, ForbiddenException, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { ROLES } from '../../common/constants/roles.constants';
import { TicketingService } from './ticketing.service';

/** Ticketing pages inside the DMS (logged-in users). Changes are limited to the administrators. */
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ticketing')
export class TicketingController {
  constructor(private readonly ticketing: TicketingService) {}

  private actor(user: AuthenticatedUser) {
    return this.ticketing.actor(user);
  }

  @SkipThrottle()
  @Get('stats')
  async stats(@CurrentUser() user: AuthenticatedUser) {
    return this.ticketing.stats(await this.actor(user));
  }

  @SkipThrottle()
  @Get('technicians')
  async technicians(@CurrentUser() user: AuthenticatedUser) {
    return this.ticketing.technicians(await this.actor(user));
  }

  // ----- service requests
  @SkipThrottle()
  @Get('service-requests')
  async listServiceRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.ticketing.listServiceRequests(await this.actor(user));
  }

  @Roles(ROLES.SYSTEM_ADMIN, ROLES.OFFICE_ADMIN, ROLES.SUPERVISOR)
  @Post('service-requests')
  @HttpCode(HttpStatus.CREATED)
  async createServiceRequest(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.ticketing.createServiceRequestAdmin(body, await this.actor(user));
  }

  @Roles(ROLES.SYSTEM_ADMIN, ROLES.OFFICE_ADMIN, ROLES.SUPERVISOR, ROLES.TECHNICIAN)
  @Post('service-requests/:id/:action')
  @HttpCode(HttpStatus.OK)
  async serviceAction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('action') action: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (user.role === ROLES.TECHNICIAN && !['start', 'complete'].includes(action)) {
      throw new ForbiddenException('IT Technicians can only start and complete service requests.');
    }
    return this.ticketing.serviceAction(id, action, body ?? {}, await this.actor(user));
  }

  // ----- borrow slips
  @SkipThrottle()
  @Get('borrow-slips')
  listBorrow() {
    return this.ticketing.listBorrow();
  }

  @Roles(ROLES.SYSTEM_ADMIN, ROLES.OFFICE_ADMIN, ROLES.SUPERVISOR)
  @Post('borrow-slips')
  @HttpCode(HttpStatus.CREATED)
  async createBorrow(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.ticketing.createBorrowAdmin(body, await this.actor(user));
  }

  @Roles(ROLES.SYSTEM_ADMIN, ROLES.OFFICE_ADMIN, ROLES.SUPERVISOR)
  @Post('borrow-slips/:id/:action')
  @HttpCode(HttpStatus.OK)
  async borrowAction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('action') action: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ticketing.borrowAction(id, action, body ?? {}, await this.actor(user));
  }
}
