import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { EmailModule } from '../email/email.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [EmailModule, AuthModule],
  controllers: [ReportsController],
})
export class ReportsModule {}
