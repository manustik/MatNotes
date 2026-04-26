import { Controller, Post, Get, Body, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { User } from '../auth/user.decorator.js';
import { AiService } from './ai.service.js';
import { AiInsightResponse } from './dto/ai-insight.dto.js';
import { WeeklySummaryResponse } from './dto/weekly-summary.dto.js';
import { PostSessionTipResponse } from './dto/post-session-tip.dto.js';
import { DailySuggestionResponse } from './dto/daily-suggestion.dto.js';
import { SparringAnalysisResponse } from './dto/sparring-analysis.dto.js';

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

  @Get('insights/history')
  async getInsightsHistory(
    @User() user: { id: string },
  ): Promise<{ created_at: string; content: any }[]> {
    return this.aiService.getInsightsHistory(user.id);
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

  @Post('post-session-tip')
  async getPostSessionTip(
    @User() user: { id: string },
    @Body() body: { sessionId: string },
  ): Promise<PostSessionTipResponse> {
    return this.aiService.generatePostSessionTip(user.id, body.sessionId);
  }

  @Get('daily-suggestion')
  async getDailySuggestion(
    @User() user: { id: string },
  ): Promise<DailySuggestionResponse | null> {
    return this.aiService.getDailySuggestion(user.id);
  }

  @Get('sparring-analysis')
  async getSparringAnalysis(
    @User() user: { id: string },
  ): Promise<SparringAnalysisResponse> {
    return this.aiService.analyzeSparring(user.id);
  }
}
