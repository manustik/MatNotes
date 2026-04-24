import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AiService } from './ai.service.js';

@Injectable()
export class AiCronService {
  private readonly logger = new Logger(AiCronService.name);

  constructor(
    private readonly aiService: AiService,
    private readonly supabaseService: SupabaseService,
  ) {}

  @Cron('0 9 * * *') // Daily at 9:00 AM
  async handleWeeklySummaries(): Promise<void> {
    this.logger.log('Running weekly summary cron job...');

    try {
      const client = this.supabaseService.getClient();

      // Get all user profiles with their ai_frequency setting
      const { data: profiles, error } = await client
        .from('profiles')
        .select('id, ai_frequency');

      if (error || !profiles) {
        this.logger.error(`Failed to fetch profiles: ${error?.message}`);
        return;
      }

      for (const profile of profiles) {
        try {
          const frequency = profile.ai_frequency || 7; // Default 7 days
          const lastSummaryDate = await this.aiService.getLastSummaryDate(
            profile.id,
          );

          const shouldGenerate = this.shouldGenerateSummary(
            lastSummaryDate,
            frequency,
          );

          if (shouldGenerate) {
            this.logger.log(
              `Generating weekly summary for user ${profile.id}`,
            );
            const summary = await this.aiService.generateWeeklySummary(
              profile.id,
            );
            await this.aiService.saveWeeklySummary(profile.id, summary);
            this.logger.log(
              `Weekly summary saved for user ${profile.id}`,
            );
          }
        } catch (err) {
          this.logger.error(
            `Failed to generate summary for user ${profile.id}: ${err}`,
          );
        }
      }

      this.logger.log('Weekly summary cron job completed.');
    } catch (err) {
      this.logger.error(`Weekly summary cron job failed: ${err}`);
    }
  }

  private shouldGenerateSummary(
    lastSummaryDate: Date | null,
    frequencyDays: number,
  ): boolean {
    if (!lastSummaryDate) return true;

    const now = new Date();
    const diffMs = now.getTime() - lastSummaryDate.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    return diffDays >= frequencyDays;
  }
}
