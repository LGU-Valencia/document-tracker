import { Module } from '@nestjs/common';
import { TicketingService } from './ticketing.service';
import { TicketingController } from './ticketing.controller';
import { TicketingPublicController } from './ticketing-public.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { MailModule } from '../mail/mail.module';
import { TicketingOtpService } from './ticketing-otp.service';

@Module({
  imports: [NotificationsModule, MailModule],
  controllers: [TicketingController, TicketingPublicController],
  providers: [TicketingService, TicketingOtpService],
})
export class TicketingModule {}
