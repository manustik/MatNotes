import {
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AiUsageLoggerService } from './ai-usage-logger.service.js';
import { AiInsightResponse } from './dto/ai-insight.dto.js';
import { WeeklySummaryResponse } from './dto/weekly-summary.dto.js';
import { PostSessionTipResponse } from './dto/post-session-tip.dto.js';
import { DailySuggestionResponse } from './dto/daily-suggestion.dto.js';
import { SparringAnalysisResponse } from './dto/sparring-analysis.dto.js';

interface AggregatedContext {
  language: string;
  json: object;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private openai: OpenAI;
  private model: string;

  // Cache: userId -> { data, timestamp }
  private insightCache = new Map<string, { data: AiInsightResponse; lastSessionDate: string; timestamp: number }>();
  private dailySuggestionCache = new Map<string, { data: DailySuggestionResponse; timestamp: number }>();

  constructor(
    private configService: ConfigService,
    private supabaseService: SupabaseService,
    private usageLogger: AiUsageLoggerService,
  ) {
    this.openai = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: this.configService.get<string>('OPENROUTER_API_KEY'),
    });
    this.model = this.configService.get<string>(
      'OPENROUTER_MODEL',
      'google/gemini-2.5-flash',
    );
  }

  /**
   * Gathers ALL user data in a single pass and returns pre-aggregated stats as compact JSON.
   * This is much more token-efficient than sending raw session data.
   */
  async gatherUserContext(userId: string): Promise<AggregatedContext> {
    const client = this.supabaseService.getClient();

    // 2 parallel queries — minimal and efficient
    const [profileRes, sessionsRes] = await Promise.all([
      client.from('profiles').select('*').eq('id', userId).single(),
      client
        .from('sessions')
        .select('*, session_techniques(technique_id, techniques(name, category)), sparring_rounds(*)')
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .limit(30),
    ]);

    const profile = profileRes.data;
    const sessions = sessionsRes.data || [];
    const language = profile?.language || 'en';

    // --- Pre-aggregate stats instead of sending raw data ---

    // Technique frequency
    const techFreq: Record<string, number> = {};
    const categoryFreq: Record<string, number> = {};
    for (const s of sessions) {
      for (const st of s.session_techniques || []) {
        const t = st.techniques;
        if (t) {
          techFreq[t.name] = (techFreq[t.name] || 0) + 1;
          categoryFreq[t.category] = (categoryFreq[t.category] || 0) + 1;
        }
      }
    }

    // Sparring stats
    let sparWins = 0, sparLosses = 0, sparDraws = 0;
    const submissionsReceived: Record<string, number> = {};
    const submissionsGiven: Record<string, number> = {};
    const partners: Record<string, { wins: number; losses: number; draws: number }> = {};

    for (const s of sessions) {
      for (const r of s.sparring_rounds || []) {
        const p = r.partner_name || 'Unknown';
        if (!partners[p]) partners[p] = { wins: 0, losses: 0, draws: 0 };

        if (r.result === 'submission' || r.result === 'positional_win') {
          sparWins++;
          partners[p].wins++;
          if (r.result === 'submission' && r.submission_used) {
            submissionsGiven[r.submission_used] = (submissionsGiven[r.submission_used] || 0) + 1;
          }
        } else if (r.result === 'submitted' || r.result === 'positional_loss') {
          sparLosses++;
          partners[p].losses++;
          if (r.result === 'submitted' && r.submission_used) {
            submissionsReceived[r.submission_used] = (submissionsReceived[r.submission_used] || 0) + 1;
          }
        } else {
          sparDraws++;
          partners[p].draws++;
        }
      }
    }

    // Session type distribution
    const typeFreq: Record<string, number> = {};
    const giFreq: Record<string, number> = {};
    let totalDuration = 0;
    let ratedCount = 0;
    let ratingSum = 0;

    // Rating trend (last 10 vs previous 10)
    const recentRatings: number[] = [];
    const olderRatings: number[] = [];

    for (let i = 0; i < sessions.length; i++) {
      const s = sessions[i];
      if (s.session_type) typeFreq[s.session_type] = (typeFreq[s.session_type] || 0) + 1;
      if (s.gi_type) giFreq[s.gi_type] = (giFreq[s.gi_type] || 0) + 1;
      if (s.duration_minutes) totalDuration += s.duration_minutes;
      if (s.rating != null) {
        ratedCount++;
        ratingSum += s.rating;
        if (i < 10) recentRatings.push(s.rating);
        else if (i < 20) olderRatings.push(s.rating);
      }
    }

    const avgRating = ratedCount > 0 ? +(ratingSum / ratedCount).toFixed(1) : null;
    const recentAvg = recentRatings.length > 0 ? +(recentRatings.reduce((a, b) => a + b, 0) / recentRatings.length).toFixed(1) : null;
    const olderAvg = olderRatings.length > 0 ? +(olderRatings.reduce((a, b) => a + b, 0) / olderRatings.length).toFixed(1) : null;

    // Last 3 session notes (most recent context, truncated)
    const recentNotes = sessions.slice(0, 3)
      .filter((s) => s.notes)
      .map((s) => ({ date: s.date?.split('T')[0], note: (s.notes || '').slice(0, 200) }));

    // Weekly frequency (last 4 weeks)
    const weeklyFreq: number[] = [0, 0, 0, 0];
    const now = Date.now();
    for (const s of sessions) {
      const weeksAgo = Math.floor((now - new Date(s.date).getTime()) / (7 * 24 * 60 * 60 * 1000));
      if (weeksAgo < 4) weeklyFreq[weeksAgo]++;
    }

    // Build compact JSON context
    const context = {
      profile: {
        belt: profile?.belt_rank || 'unknown',
        stripes: profile?.belt_degrees ?? 0,
        weekly_goal: profile?.weekly_goal ?? 3,
        display_name: profile?.display_name || 'User',
      },
      stats: {
        total_sessions: sessions.length,
        avg_rating: avgRating,
        rating_trend: recentAvg && olderAvg ? (recentAvg > olderAvg ? 'improving' : recentAvg < olderAvg ? 'declining' : 'stable') : 'insufficient_data',
        recent_avg_rating: recentAvg,
        total_duration_hours: +(totalDuration / 60).toFixed(1),
        weekly_frequency: weeklyFreq,
        session_types: typeFreq,
        gi_distribution: giFreq,
      },
      techniques: {
        practiced: Object.entries(techFreq).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([name, count]) => ({ name, count })),
        categories: Object.entries(categoryFreq).sort((a, b) => b[1] - a[1]).map(([cat, count]) => ({ category: cat, count })),
        neglected_categories: ['guard', 'passes', 'sweeps', 'takedowns', 'submissions', 'escapes', 'positions', 'transitions']
          .filter((c) => !categoryFreq[c] || categoryFreq[c] < 2),
      },
      sparring: {
        record: { wins: sparWins, losses: sparLosses, draws: sparDraws },
        submissions_received: Object.entries(submissionsReceived).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sub, count]) => ({ submission: sub, count })),
        submissions_given: Object.entries(submissionsGiven).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sub, count]) => ({ submission: sub, count })),
        top_partners: Object.entries(partners).sort((a, b) => (b[1].wins + b[1].losses + b[1].draws) - (a[1].wins + a[1].losses + a[1].draws)).slice(0, 5)
          .map(([name, record]) => ({ name, ...record })),
      },
      recent_notes: recentNotes,
    };

    return { language, json: context };
  }

  /**
   * Checks if user has PRO access (subscription or active trial).
   */
  private async isProUser(userId: string): Promise<boolean> {
    const client = this.supabaseService.getClient();
    const { data: profile } = await client
      .from('profiles')
      .select('subscription_tier, trial_ends_at')
      .eq('id', userId)
      .single();

    const tier = profile?.subscription_tier || 'free';
    const trialEndsAt = profile?.trial_ends_at;
    return tier === 'pro' || (!!trialEndsAt && new Date(trialEndsAt) > new Date());
  }

  /**
   * Checks subscription tier and AI usage limits.
   * FREE tier: max 1 AI insight per month.
   * PRO tier (or active trial): unlimited.
   * Resets counter if ai_uses_reset_at is older than 30 days.
   */
  private async checkAndIncrementAiUsage(userId: string): Promise<void> {
    const client = this.supabaseService.getClient();

    const { data: profile } = await client
      .from('profiles')
      .select('subscription_tier, ai_uses_this_month, ai_uses_reset_at, trial_ends_at')
      .eq('id', userId)
      .single();

    const tier = profile?.subscription_tier || 'free';
    const trialEndsAt = profile?.trial_ends_at;
    const isPro = tier === 'pro' || (!!trialEndsAt && new Date(trialEndsAt) > new Date());

    let usesThisMonth = profile?.ai_uses_this_month || 0;
    const resetAt = profile?.ai_uses_reset_at
      ? new Date(profile.ai_uses_reset_at)
      : null;

    // Reset counter if older than 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    if (!resetAt || resetAt < thirtyDaysAgo) {
      usesThisMonth = 0;
      await client
        .from('profiles')
        .update({
          ai_uses_this_month: 0,
          ai_uses_reset_at: new Date().toISOString(),
        })
        .eq('id', userId);
    }

    // Check limit for free tier (no active trial)
    if (!isPro && usesThisMonth >= 1) {
      throw new HttpException(
        'Upgrade to Pro for unlimited AI insights',
        HttpStatus.FORBIDDEN,
      );
    }

    // Increment usage
    await client
      .from('profiles')
      .update({ ai_uses_this_month: usesThisMonth + 1 })
      .eq('id', userId);
  }

  async getInsightsHistory(userId: string): Promise<{ created_at: string; content: any }[]> {
    const client = this.supabaseService.getClient();
    const { data, error } = await client
      .from('ai_summaries')
      .select('created_at, content')
      .eq('user_id', userId)
      .filter('content->>type', 'eq', 'insights')
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) {
      this.logger.error(`Failed to load insights history: ${error.message}`);
      return [];
    }

    return data || [];
  }

  async generateInsights(userId: string): Promise<AiInsightResponse> {
    // Check cache — if last session hasn't changed, return cached
    const cached = this.insightCache.get(userId);
    const client = this.supabaseService.getClient();

    const { data: latestSession } = await client
      .from('sessions')
      .select('date')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .limit(1)
      .single();

    const latestDate = latestSession?.date || '';

    if (cached && cached.lastSessionDate === latestDate && (Date.now() - cached.timestamp) < 3600000) {
      this.logger.log(`Returning cached insights for user ${userId}`);
      return cached.data;
    }

    // Change detection: check if anything has changed since last insight
    const { data: lastInsight } = await client
      .from('ai_summaries')
      .select('created_at')
      .eq('user_id', userId)
      .filter('content->>type', 'eq', 'insights')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (lastInsight) {
      const lastInsightDate = lastInsight.created_at;

      const [sessionsAfter, profileRes] = await Promise.all([
        client
          .from('sessions')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .gt('created_at', lastInsightDate),
        client
          .from('profiles')
          .select('updated_at')
          .eq('id', userId)
          .gt('updated_at', lastInsightDate)
          .single(),
      ]);

      const newSessionsCount = sessionsAfter.count || 0;
      const profileUpdated = !!profileRes.data;

      if (newSessionsCount === 0 && !profileUpdated) {
        throw new HttpException(
          'No new training data to analyze. Log more sessions and try again.',
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    // Check subscription limits before making the AI call
    await this.checkAndIncrementAiUsage(userId);

    const { json, language } = await this.gatherUserContext(userId);
    const langLabel = language === 'es' ? 'Spanish' : 'English';

    const systemPrompt = `You are a world-class BJJ black belt coach with 20+ years of competition and teaching experience. Respond ONLY in ${langLabel}.

You are analyzing a student's training journal. Your job is to think deeply about their game and provide the kind of advice a high-level private coach would give.

CRITICAL — Belt-level restrictions (IBJJF 2024 rules):
- WHITE belt: Straight ankle lock IS allowed (from straight ashi garami, outside ashi garami, 50/50, and saddle/inside sankaku as a control position). Must turn AWAY from the knee when attacking ankle lock. NO heel hooks, NO knee reaping, NO wrist locks, NO bicep slicers, NO calf slicers, NO kneebars, NO toe holds. Saddle position is LEGAL as a position but only straight ankle lock can be attacked from it. Focus on fundamentals: basic positions, escapes, simple sweeps, straight armbar, triangle, RNC, kimura, americana, guillotine, and straight ankle lock.
- BLUE belt: Same as white + wrist locks allowed. Straight ankle lock still the only leg lock. Start developing guard systems and passing chains.
- PURPLE belt: Same as blue + kneebar and toe hold added in no-gi. Can start learning heel hooks conceptually but NOT in gi competition. More advanced guards (berimbolo, deep half, etc).
- BROWN belt: Same as purple + kneebar and toe hold in gi. Advanced game development.
- BLACK belt: All techniques allowed in no-gi (including heel hooks and inside heel hooks). In gi: still no heel hooks but kneebar, toe hold, calf slicer allowed.

NEVER recommend techniques that are illegal at the student's belt level for competition. If they're a white belt, do NOT suggest leg locks or wrist locks.

For technique_suggestions: Use your expert BJJ knowledge to REASON about what techniques would naturally complement their current game. Think about:
- What positions they play → what attacks/sweeps/escapes chain from those positions
- What submissions they get caught with → what specific defenses and counters exist
- What their A-game is → what B-game options branch from the same setups
- Their belt level → what concepts they should be developing at this stage
- Common BJJ game development paths (e.g., closed guard → spider guard → lasso is a natural progression)

Be SPECIFIC: don't say "work on escapes", say "learn the elbow-knee mount escape because you're getting caught in mount by arm triangles — this escape specifically addresses the underhook problem that leads to arm triangles".

IMPORTANT: Write naturally as a coach. NEVER include JSON field names, variable names, or technical data keys in your responses (e.g., never write "neglected_categories", "rating_trend", "positional_loss" etc). Translate all data into natural human language.

Return ONLY valid JSON:
{
  "summary": "2-3 sentence coach assessment, like you're talking to the student after watching them train",
  "strengths": ["max 4, specific and encouraging"],
  "weaknesses": ["max 4, specific with concrete examples from their data"],
  "recommendations": [{"title":"specific action","description":"detailed explanation with drill/exercise","priority":"high|medium|low"}],
  "technique_suggestions": [{"name":"technique name","reason":"detailed reasoning connecting to their current game","drill":"specific drill or exercise to learn this technique (reps, partner work, positional sparring setup)"}],
  "weekly_focus": "concrete weekly plan (e.g., 'Start each session with 5min of hip escape drills, then 3 rounds of positional sparring from mount bottom')",
  "motivation": "personal and specific, reference their actual progress and data"
}`;

    const startedAt = Date.now();
    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: JSON.stringify(json) },
        ],
        temperature: 0.7,
        max_tokens: 4000,
      });

      void this.usageLogger.log({
        userId,
        feature: 'insights',
        model: this.model,
        response,
        durationMs: Date.now() - startedAt,
        success: true,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('Empty response from AI');

      const parsed = this.parseJsonResponse<AiInsightResponse>(content);

      // Cache the result
      this.insightCache.set(userId, {
        data: parsed,
        lastSessionDate: latestDate,
        timestamp: Date.now(),
      });

      // Save to DB for history
      const { error: insertError } = await client.from('ai_summaries').insert({
        user_id: userId,
        period_start: new Date().toISOString(),
        period_end: new Date().toISOString(),
        content: { type: 'insights', ...parsed },
      });

      if (insertError) {
        this.logger.error(`Failed to save insights to DB: ${insertError.message}`);
      }

      return parsed;
    } catch (error) {
      void this.usageLogger.log({
        userId,
        feature: 'insights',
        model: this.model,
        durationMs: Date.now() - startedAt,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      if (error instanceof HttpException) throw error;
      this.logger.error(`Failed to generate insights: ${error}`);
      throw new HttpException(
        'Failed to generate AI insights. Please try again later.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  async generateWeeklySummary(userId: string): Promise<WeeklySummaryResponse> {
    const client = this.supabaseService.getClient();

    // Only load this week's data — not all 30 sessions
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const periodStr = `${this.formatDate(weekAgo)}-${this.formatDate(today)}`;

    const [profileRes, sessionsRes] = await Promise.all([
      client.from('profiles').select('belt_rank, language, display_name').eq('id', userId).single(),
      client
        .from('sessions')
        .select('date, rating, gi_type, session_type, duration_minutes, notes, session_techniques(techniques(name, category)), sparring_rounds(result, submission_used)')
        .eq('user_id', userId)
        .gte('date', weekAgo.toISOString())
        .order('date', { ascending: false }),
    ]);

    const profile = profileRes.data;
    const sessions = sessionsRes.data || [];
    const language = profile?.language || 'en';
    const langLabel = language === 'es' ? 'Spanish' : 'English';

    if (sessions.length === 0) {
      return {
        period: periodStr,
        sessions_count: 0,
        total_duration_minutes: 0,
        highlights: [],
        areas_trained: [],
        sparring_record: { wins: 0, losses: 0, draws: 0 },
        progress_notes: '',
        next_week_plan: '',
        coach_message: '',
      };
    }

    // Pre-aggregate weekly stats
    let totalDuration = 0;
    let wins = 0, losses = 0, draws = 0;
    const catCount: Record<string, number> = {};
    const notes: string[] = [];

    for (const s of sessions) {
      if (s.duration_minutes) totalDuration += s.duration_minutes;
      if (s.notes) notes.push(s.notes.slice(0, 100));
      for (const st of (s as any).session_techniques || []) {
        const t = (st as any).techniques;
        if (t) catCount[t.category] = (catCount[t.category] || 0) + 1;
      }
      for (const r of s.sparring_rounds || []) {
        if (r.result === 'submission' || r.result === 'positional_win') wins++;
        else if (r.result === 'submitted' || r.result === 'positional_loss') losses++;
        else draws++;
      }
    }

    const weekContext = {
      name: profile?.display_name || 'User',
      belt: profile?.belt_rank,
      sessions: sessions.length,
      duration: totalDuration,
      categories: catCount,
      sparring: { wins, losses, draws },
      notes: notes.slice(0, 3),
    };

    const prompt = `BJJ coach. Weekly summary for ${langLabel}. Period: ${periodStr}. Data: ${JSON.stringify(weekContext)}. Return ONLY valid JSON in ${langLabel}: {"period":"${periodStr}","sessions_count":${sessions.length},"total_duration_minutes":${totalDuration},"highlights":["max 3"],"areas_trained":[{"category":"x","count":0}],"sparring_record":{"wins":${wins},"losses":${losses},"draws":${draws}},"progress_notes":"1-2 sentences","next_week_plan":"1-2 sentences","coach_message":"motivational 1 sentence"}`;

    const startedAt = Date.now();
    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: `Respond ONLY with valid JSON in ${langLabel}. All text values in ${langLabel}. No greetings.` },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 500,
      });

      void this.usageLogger.log({
        userId,
        feature: 'weekly_summary',
        model: this.model,
        response,
        durationMs: Date.now() - startedAt,
        success: true,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('Empty response from AI');

      return this.parseJsonResponse<WeeklySummaryResponse>(content);
    } catch (error) {
      void this.usageLogger.log({
        userId,
        feature: 'weekly_summary',
        model: this.model,
        durationMs: Date.now() - startedAt,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      if (error instanceof HttpException) throw error;
      this.logger.error(`Failed to generate weekly summary: ${error}`);
      throw new HttpException(
        'Failed to generate weekly summary. Please try again later.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  async saveWeeklySummary(userId: string, summary: WeeklySummaryResponse): Promise<void> {
    const client = this.supabaseService.getClient();
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const { error } = await client.from('ai_summaries').insert({
      user_id: userId,
      period_start: weekAgo.toISOString(),
      period_end: today.toISOString(),
      content: summary,
    });

    if (error) {
      this.logger.error(`Failed to save weekly summary: ${error.message}`);
    }
  }

  async getLatestSummary(userId: string): Promise<WeeklySummaryResponse | null> {
    const client = this.supabaseService.getClient();

    // Only get weekly summaries (have 'period' field), NOT insights (have 'type' field)
    const { data, error } = await client
      .from('ai_summaries')
      .select('content')
      .eq('user_id', userId)
      .not('content->>period', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !data) return null;
    return data.content as WeeklySummaryResponse;
  }

  async getLastSummaryDate(userId: string): Promise<Date | null> {
    const client = this.supabaseService.getClient();
    const { data, error } = await client
      .from('ai_summaries')
      .select('created_at')
      .eq('user_id', userId)
      .not('content->>period', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !data) return null;
    return new Date(data.created_at);
  }

  async generatePostSessionTip(userId: string, sessionId: string): Promise<PostSessionTipResponse> {
    const isPro = await this.isProUser(userId);

    if (!isPro) {
      return { tip: 'Great session! Keep training consistently.' };
    }

    const client = this.supabaseService.getClient();

    const [sessionRes, profileRes] = await Promise.all([
      client
        .from('sessions')
        .select('*, session_techniques(technique_id, techniques(name, category)), sparring_rounds(*)')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single(),
      client.from('profiles').select('belt_rank, language').eq('id', userId).single(),
    ]);

    if (!sessionRes.data) {
      throw new HttpException('Session not found', HttpStatus.NOT_FOUND);
    }

    const session = sessionRes.data;
    const profile = profileRes.data;
    const language = profile?.language || 'en';
    const langLabel = language === 'es' ? 'Spanish' : 'English';
    const belt = profile?.belt_rank || 'unknown';

    const techniques = (session.session_techniques || [])
      .map((st: any) => st.techniques?.name)
      .filter(Boolean);

    const sparringCount = (session.sparring_rounds || []).length;

    const sessionContext = {
      date: session.date,
      type: session.session_type,
      gi: session.gi_type,
      duration: session.duration_minutes,
      rating: session.rating,
      techniques,
      sparring_rounds: sparringCount,
      notes: session.notes?.slice(0, 300) || null,
      belt,
    };

    const systemPrompt = `You are a BJJ coach. Based on this training session, give ONE specific actionable tip in 2 sentences max. Respond in ${langLabel}. Return JSON: {"tip": "your tip here"}`;

    const startedAt = Date.now();
    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: JSON.stringify(sessionContext) },
        ],
        temperature: 0.7,
        max_tokens: 200,
      });

      void this.usageLogger.log({
        userId,
        feature: 'post_session_tip',
        model: this.model,
        response,
        durationMs: Date.now() - startedAt,
        success: true,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('Empty response from AI');

      return this.parseJsonResponse<PostSessionTipResponse>(content);
    } catch (error) {
      void this.usageLogger.log({
        userId,
        feature: 'post_session_tip',
        model: this.model,
        durationMs: Date.now() - startedAt,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      if (error instanceof HttpException) throw error;
      this.logger.error(`Failed to generate post-session tip: ${error}`);
      throw new HttpException(
        'Failed to generate post-session tip. Please try again later.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  async getDailySuggestion(userId: string): Promise<DailySuggestionResponse | null> {
    const isPro = await this.isProUser(userId);
    if (!isPro) return null;

    // Check 24h cache
    const cached = this.dailySuggestionCache.get(userId);
    if (cached && (Date.now() - cached.timestamp) < 24 * 60 * 60 * 1000) {
      return cached.data;
    }

    const client = this.supabaseService.getClient();

    // Minimal query — only what we need
    const [profileRes, sessionsRes] = await Promise.all([
      client.from('profiles').select('belt_rank, language').eq('id', userId).single(),
      client
        .from('sessions')
        .select('date, session_techniques(techniques(name, category))')
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .limit(10),
    ]);

    const profile = profileRes.data;
    const sessions = sessionsRes.data || [];
    if (sessions.length === 0) return null;

    const language = profile?.language || 'en';
    const langLabel = language === 'es' ? 'Spanish' : 'English';

    // Pre-calculate: recent categories + top techniques (no raw data to AI)
    const recentCats = new Set<string>();
    const topTechs: string[] = [];
    for (const s of sessions.slice(0, 5)) {
      for (const st of (s as any).session_techniques || []) {
        const t = (st as any).techniques;
        if (t) { recentCats.add(t.category); topTechs.push(t.name); }
      }
    }
    const neglected = ['guard','passes','sweeps','takedowns','submissions','escapes','positions','transitions']
      .filter(c => !recentCats.has(c));

    // Compact but valuable prompt — strict JSON output
    const prompt = `BJJ coach. ${profile?.belt_rank || 'white'} belt. Recent: ${topTechs.slice(0,8).join(', ')}. Neglected: ${neglected.join(', ') || 'none'}. ${langLabel}. Respond with ONLY valid JSON, no text before or after: {"suggestion":"2-3 sentences: why this technique fits their game + a specific 5-min drill","category":"one of: guard/passes/sweeps/takedowns/submissions/escapes/positions/transitions","technique":"Technique Name"}`;

    const startedAt = Date.now();
    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: `You respond ONLY with valid JSON in ${langLabel}. No greetings, no explanations, just the JSON object. All text values must be in ${langLabel}.` },
          { role: 'user', content: prompt },
        ],
        temperature: 0.8,
        max_tokens: 250,
      });

      void this.usageLogger.log({
        userId,
        feature: 'daily_suggestion',
        model: this.model,
        response,
        durationMs: Date.now() - startedAt,
        success: true,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('Empty response from AI');

      const parsed = this.parseJsonResponse<DailySuggestionResponse>(content);

      // Cache for 24 hours
      this.dailySuggestionCache.set(userId, { data: parsed, timestamp: Date.now() });

      return parsed;
    } catch (error) {
      void this.usageLogger.log({
        userId,
        feature: 'daily_suggestion',
        model: this.model,
        durationMs: Date.now() - startedAt,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      if (error instanceof HttpException) throw error;
      this.logger.error(`Failed to generate daily suggestion: ${error}`);
      throw new HttpException(
        'Failed to generate daily suggestion. Please try again later.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  async analyzeSparring(userId: string): Promise<SparringAnalysisResponse> {
    const isPro = await this.isProUser(userId);

    if (!isPro) {
      throw new HttpException(
        'Upgrade to Pro for sparring analysis',
        HttpStatus.FORBIDDEN,
      );
    }

    const client = this.supabaseService.getClient();

    const [profileRes, sessionsRes] = await Promise.all([
      client.from('profiles').select('belt_rank, language').eq('id', userId).single(),
      client
        .from('sessions')
        .select('date, sparring_rounds(*)')
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .limit(30),
    ]);

    const profile = profileRes.data;
    const sessions = sessionsRes.data || [];
    const language = profile?.language || 'en';
    const langLabel = language === 'es' ? 'Spanish' : 'English';

    // Group sparring data by partner and submissions
    const partnerStats: Record<string, { wins: number; losses: number; draws: number; submissions_given: string[]; submissions_received: string[] }> = {};
    const allRounds: any[] = [];

    for (const s of sessions) {
      for (const r of (s as any).sparring_rounds || []) {
        allRounds.push({ ...r, session_date: s.date });
        const p = r.partner_name || 'Unknown';
        if (!partnerStats[p]) {
          partnerStats[p] = { wins: 0, losses: 0, draws: 0, submissions_given: [], submissions_received: [] };
        }

        if (r.result === 'submission' || r.result === 'positional_win') {
          partnerStats[p].wins++;
          if (r.submission_used) partnerStats[p].submissions_given.push(r.submission_used);
        } else if (r.result === 'submitted' || r.result === 'positional_loss') {
          partnerStats[p].losses++;
          if (r.submission_used) partnerStats[p].submissions_received.push(r.submission_used);
        } else {
          partnerStats[p].draws++;
        }
      }
    }

    if (allRounds.length === 0) {
      return { patterns: [{ title: 'No sparring data', description: 'Log some sparring rounds to get analysis.' }] };
    }

    const sparringContext = {
      belt: profile?.belt_rank || 'unknown',
      total_rounds: allRounds.length,
      partner_stats: Object.entries(partnerStats)
        .sort((a, b) => {
          const totalA = a[1].wins + a[1].losses + a[1].draws;
          const totalB = b[1].wins + b[1].losses + b[1].draws;
          return totalB - totalA;
        })
        .slice(0, 10)
        .map(([name, stats]) => ({ name, ...stats })),
    };

    const systemPrompt = `Analyze these sparring rounds and identify 3-5 patterns. Respond in ${langLabel}. Return JSON: {"patterns": [{"title": "...", "description": "..."}]}`;

    const startedAt = Date.now();
    try {
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: JSON.stringify(sparringContext) },
        ],
        temperature: 0.7,
        max_tokens: 1500,
      });

      void this.usageLogger.log({
        userId,
        feature: 'sparring_analysis',
        model: this.model,
        response,
        durationMs: Date.now() - startedAt,
        success: true,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('Empty response from AI');

      return this.parseJsonResponse<SparringAnalysisResponse>(content);
    } catch (error) {
      void this.usageLogger.log({
        userId,
        feature: 'sparring_analysis',
        model: this.model,
        durationMs: Date.now() - startedAt,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      if (error instanceof HttpException) throw error;
      this.logger.error(`Failed to analyze sparring: ${error}`);
      throw new HttpException(
        'Failed to analyze sparring. Please try again later.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  private parseJsonResponse<T>(content: string): T {
    let cleaned = content.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      this.logger.error(`Failed to parse AI response: ${cleaned.substring(0, 200)}`);
      throw new HttpException(
        'AI returned an invalid response. Please try again.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  private formatDate(date: Date): string {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
