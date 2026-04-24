import { Controller, Post, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { User } from '../auth/user.decorator.js';
import { AiService } from './ai.service.js';
import { AiInsightResponse } from './dto/ai-insight.dto.js';
import { WeeklySummaryResponse } from './dto/weekly-summary.dto.js';

@Controller('ai')
@UseGuards(AuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('insights')
  async getInsights(
    @User() user: { id: string },
  ): Promise<AiInsightResponse> {
    return this.aiService.generateInsights(user.id);
  }

  @Get('weekly-summary')
  async getWeeklySummary(
    @User() user: { id: string },
  ): Promise<WeeklySummaryResponse> {
    return this.aiService.generateWeeklySummary(user.id);
  }

  @Get('weekly-summary/latest')
  async getLatestWeeklySummary(
    @User() user: { id: string },
  ): Promise<WeeklySummaryResponse | null> {
    return this.aiService.getLatestSummary(user.id);
  }
}
