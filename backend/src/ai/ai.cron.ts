import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AiService } from './ai.service.js';

@Injectable()
export class AiCronService {
  private readonly logger = new Logger(AiCronService.name);

  constructor(
    private readonly aiService: AiService,
    private readonly supabaseService: SupabaseService,
  ) {}

  @Cron('0 9 * * 1') // Every Monday at 9:00 AM
  async handleWeeklySummaries(): Promise<void> {
    this.logger.log('Running weekly summary cron job...');

    try {
      const client = this.supabaseService.getClient();

      const { data: profiles, error } = await client
        .from('profiles')
        .select('id');

      if (error || !profiles) {
        this.logger.error(`Failed to fetch profiles: ${error?.message}`);
        return;
      }

      for (const profile of profiles) {
        try {
          // Only generate if user has sessions in the last 7 days
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);

          const { count } = await client
            .from('sessions')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', profile.id)
            .gte('date', weekAgo.toISOString());

          if (!count || count === 0) {
            this.logger.log(`Skipping user ${profile.id} — no sessions this week`);
            continue;
          }

          this.logger.log(`Generating weekly summary for user ${profile.id} (${count} sessions)`);
          const summary = await this.aiService.generateWeeklySummary(profile.id);
          await this.aiService.saveWeeklySummary(profile.id, summary);
          this.logger.log(`Weekly summary saved for user ${profile.id}`);
        } catch (err) {
          this.logger.error(`Failed for user ${profile.id}: ${err}`);
        }
      }

      this.logger.log('Weekly summary cron job completed.');
    } catch (err) {
      this.logger.error(`Weekly summary cron job failed: ${err}`);
    }
  }
}
