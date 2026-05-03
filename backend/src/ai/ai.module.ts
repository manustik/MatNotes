import { Module } from '@nestjs/common';
import { AiService } from './ai.service.js';
import { AiController } from './ai.controller.js';
import { AiCronService } from './ai.cron.js';
import { AiUsageLoggerService } from './ai-usage-logger.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [AiController],
  providers: [AiService, AiCronService, AiUsageLoggerService],
  exports: [AiUsageLoggerService],
})
export class AiModule {}
