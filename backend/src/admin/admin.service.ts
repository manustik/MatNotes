import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

export interface AiUsagePeriod {
  from: string;
  to: string;
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(private supabaseService: SupabaseService) {}

  private resolvePeriod(days: number): AiUsagePeriod {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - days);
    return { from: from.toISOString(), to: to.toISOString() };
  }

  async getAiUsage(days: number): Promise<{
    period: AiUsagePeriod;
    totals: {
      total_calls: number;
      total_tokens: number;
      total_cost_usd: number;
      unique_users: number;
    };
    by_user: any[];
    by_feature: any[];
    daily: any[];
  }> {
    const period = this.resolvePeriod(days);
    const client = this.supabaseService.getClient();

    const [byUserRes, byFeatureRes, dailyRes] = await Promise.all([
      client.rpc('get_ai_usage_by_user', { p_from: period.from, p_to: period.to }),
      client.rpc('get_ai_usage_by_feature', { p_from: period.from, p_to: period.to }),
      client.rpc('get_ai_usage_daily', { p_from: period.from, p_to: period.to }),
    ]);

    if (byUserRes.error) this.logger.error(`by_user RPC failed: ${byUserRes.error.message}`);
    if (byFeatureRes.error) this.logger.error(`by_feature RPC failed: ${byFeatureRes.error.message}`);
    if (dailyRes.error) this.logger.error(`daily RPC failed: ${dailyRes.error.message}`);

    const byUser    = byUserRes.data    ?? [];
    const byFeature = byFeatureRes.data ?? [];
    const daily     = dailyRes.data     ?? [];

    const totals = byFeature.reduce(
      (acc: { total_calls: number; total_tokens: number; total_cost_usd: number }, row: any) => {
        acc.total_calls    += Number(row.total_calls)    || 0;
        acc.total_tokens   += Number(row.total_tokens)   || 0;
        acc.total_cost_usd += Number(row.total_cost_usd) || 0;
        return acc;
      },
      { total_calls: 0, total_tokens: 0, total_cost_usd: 0 },
    );

    return {
      period,
      totals: { ...totals, unique_users: byUser.length },
      by_user: byUser,
      by_feature: byFeature,
      daily,
    };
  }
}
