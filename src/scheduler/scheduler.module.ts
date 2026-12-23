import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PromosModule } from '../promos/promos.module';
import { SchedulerService } from './scheduler.service';
import { PlansModule } from '../plans/plans.module';
import { BookingsModule } from '../bookings/bookings.module';
import { ShopsModule } from '../shops/shops.module';

@Module({
  imports: [ScheduleModule.forRoot(), PromosModule, PlansModule, BookingsModule, ShopsModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
