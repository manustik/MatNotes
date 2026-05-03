import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { SupabaseModule } from './supabase/supabase.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AiModule } from './ai/ai.module.js';
import { StripeModule } from './stripe/stripe.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { AdminModule } from './admin/admin.module.js';
import { CodesModule } from './codes/codes.module.js';
import { AnnouncementsModule } from './announcements/announcements.module.js';
import { TestFactoryModule } from './test-factory/test-factory.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    SupabaseModule,
    AuthModule,
    AiModule,
    StripeModule,
    ReportsModule,
    AdminModule,
    CodesModule,
    AnnouncementsModule,
    TestFactoryModule,
  ],
})
export class AppModule {}
