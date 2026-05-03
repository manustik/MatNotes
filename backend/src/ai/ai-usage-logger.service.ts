import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

export type AiFeature =
  | 'insights'
  | 'weekly_summary'
  | 'post_session_tip'
  | 'daily_suggestion'
  | 'sparring_analysis';

interface ModelPricing {
  inputPer1M: number;
  outputPer1M: number;
}

// USD per 1M tokens (OpenRouter pass-through pricing, approximate).
// Update if you switch models or pricing changes.
const MODEL_PRICING: Record<string, ModelPricing> = {
  'google/gemini-2.5-flash':       { inputPer1M: 0.075, outputPer1M: 0.30 },
  'google/gemini-2.5-pro':         { inputPer1M: 1.25,  outputPer1M: 10.00 },
  'google/gemini-2.0-flash-001':   { inputPer1M: 0.10,  outputPer1M: 0.40 },
  'anthropic/claude-3.5-sonnet':   { inputPer1M: 3.00,  outputPer1M: 15.00 },
  'anthropic/claude-3.5-haiku':    { inputPer1M: 0.80,  outputPer1M: 4.00 },
  'openai/gpt-4o-mini':            { inputPer1M: 0.15,  outputPer1M: 0.60 },
  'openai/gpt-4o':                 { inputPer1M: 2.50,  outputPer1M: 10.00 },
};

const DEFAULT_PRICING: ModelPricing = { inputPer1M: 0.10, outputPer1M: 0.40 };

interface UsageLikeResponse {
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

interface LogParams {
  userId: string;
  feature: AiFeature;
  model: string;
  response?: UsageLikeResponse;
  durationMs?: number;
  success: boolean;
  errorMessage?: string;
}

@Injectable()
export class AiUsageLoggerService {
  private readonly logger = new Logger(AiUsageLoggerService.name);

  constructor(private readonly supabaseService: SupabaseService) {}

  private estimateCostUsd(
    model: string,
    inputTokens: number,
    outputTokens: number,
  ): number {
    const pricing = MODEL_PRICING[model] ?? DEFAULT_PRICING;
    const cost =
      (inputTokens / 1_000_000) * pricing.inputPer1M +
      (outputTokens / 1_000_000) * pricing.outputPer1M;
    // Round to 6 decimals (matches numeric(12,6) column)
    return Math.round(cost * 1_000_000) / 1_000_000;
  }

  /**
   * Fire-and-forget log of an AI call. Never throws — logging must
   * not break the main flow.
   */
  async log(params: LogParams): Promise<void> {
    try {
      const inputTokens  = params.response?.usage?.prompt_tokens ?? 0;
      const outputTokens = params.response?.usage?.completion_tokens ?? 0;
      const totalTokens  =
        params.response?.usage?.total_tokens ?? inputTokens + outputTokens;
      const costUsd = this.estimateCostUsd(params.model, inputTokens, outputTokens);

      const client = this.supabaseService.getClient();
      const { error } = await client.from('ai_usage_logs').insert({
        user_id: params.userId,
        feature: params.feature,
        model: params.model,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        total_tokens: totalTokens,
        cost_usd: costUsd,
        success: params.success,
        error_message: params.errorMessage ?? null,
        duration_ms: params.durationMs ?? null,
      });

      if (error) {
        this.logger.warn(`Failed to log AI usage: ${error.message}`);
      }
    } catch (err) {
      this.logger.warn(`Exception while logging AI usage: ${err}`);
    }
  }
}
