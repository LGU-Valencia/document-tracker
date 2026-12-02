import { Module } from '@nestjs/common';
import { TicketingService } from './ticketing.service';
import { TicketingController } from './ticketing.controller';
import { TicketingPublicController } from './ticketing-public.controller';

@Module({
  controllers: [TicketingController, TicketingPublicController],
  providers: [TicketingService],
})
export class TicketingModule {}
