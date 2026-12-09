import { Module } from '@nestjs/common';
import { TicketingService } from './ticketing.service';
import { TicketingController } from './ticketing.controller';
import { TicketingPublicController } from './ticketing-public.controller';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [TicketingController, TicketingPublicController],
  providers: [TicketingService],
})
export class TicketingModule {}
