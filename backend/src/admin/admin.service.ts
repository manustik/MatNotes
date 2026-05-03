import { Injectable, Logger, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

export interface Period {
  from: string;
  to: string;
}

export type UserAction =
  | 'ban'
  | 'unban'
  | 'mark_bot'
  | 'unmark_bot'
  | 'grant_pro'
  | 'revoke_pro';

export interface CreateDiscountCodeInput {
  code: string;
  description?: string;
  granted_pro_days: number;
  max_uses?: number | null;
  expires_at?: string | null;
}

export interface CreateAnnouncementInput {
  title: string;
  body: string;
  icon?: string | null;
  color?: 'info' | 'success' | 'warning' | 'danger';
  cta_label?: string | null;
  cta_url?: string | null;
  target_tier?: 'all' | 'free' | 'pro' | 'trial';
  target_country?: string | null;
  target_user_id?: string | null;
  expires_at?: string | null;
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(private supabaseService: SupabaseService) {}

  private resolvePeriod(days: number): Period {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - days);
    return { from: from.toISOString(), to: to.toISOString() };
  }

  // ----------------------------------------------------------
  // AI usage dashboard (existing)
  // ----------------------------------------------------------
  async getAiUsage(days: number) {
    const period = this.resolvePeriod(days);
    const client = this.supabaseService.getClient();

    const [byUserRes, byFeatureRes, dailyRes] = await Promise.all([
      client.rpc('get_ai_usage_by_user',    { p_from: period.from, p_to: period.to }),
      client.rpc('get_ai_usage_by_feature', { p_from: period.from, p_to: period.to }),
      client.rpc('get_ai_usage_daily',      { p_from: period.from, p_to: period.to }),
    ]);

    if (byUserRes.error)    this.logger.error(`by_user RPC failed: ${byUserRes.error.message}`);
    if (byFeatureRes.error) this.logger.error(`by_feature RPC failed: ${byFeatureRes.error.message}`);
    if (dailyRes.error)     this.logger.error(`daily RPC failed: ${dailyRes.error.message}`);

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

  // ----------------------------------------------------------
  // Overview (new)
  // ----------------------------------------------------------
  async getOverview(days: number) {
    const period = this.resolvePeriod(days);
    const client = this.supabaseService.getClient();
    const { data, error } = await client.rpc('get_admin_overview', {
      p_from: period.from,
      p_to: period.to,
    });
    if (error) {
      this.logger.error(`get_admin_overview failed: ${error.message}`);
      throw error;
    }
    return data;
  }

  // ----------------------------------------------------------
  // Users list (new)
  // ----------------------------------------------------------
  async listUsers(opts: {
    search?: string;
    tier?: 'pro' | 'trial' | 'free';
    country?: string;
    includeBots?: boolean;
    page?: number;
    pageSize?: number;
  }) {
    const pageSize = Math.min(Math.max(opts.pageSize ?? 50, 1), 200);
    const page = Math.max(opts.page ?? 1, 1);
    const offset = (page - 1) * pageSize;

    const client = this.supabaseService.getClient();
    const { data, error } = await client.rpc('get_admin_users', {
      p_search: opts.search ?? null,
      p_tier: opts.tier ?? null,
      p_country: opts.country ?? null,
      p_include_bots: opts.includeBots ?? false,
      p_limit: pageSize,
      p_offset: offset,
    });

    if (error) {
      this.logger.error(`get_admin_users failed: ${error.message}`);
      throw error;
    }

    const rows = data ?? [];
    const totalCount = rows.length > 0 ? Number(rows[0].total_count) : 0;

    return {
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      // Strip total_count from each row to keep payload tidy
      users: rows.map((r: any) => {
        const { total_count, ...rest } = r;
        return rest;
      }),
    };
  }

  // ----------------------------------------------------------
  // User detail (new)
  // ----------------------------------------------------------
  async getUserDetail(userId: string) {
    const client = this.supabaseService.getClient();
    const { data, error } = await client.rpc('get_admin_user_detail', {
      p_user_id: userId,
    });
    if (error) {
      this.logger.error(`get_admin_user_detail failed: ${error.message}`);
      throw error;
    }
    if (!data || !data.profile) {
      throw new NotFoundException('User not found');
    }
    return data;
  }

  // ----------------------------------------------------------
  // User actions (new)
  // ----------------------------------------------------------
  async runUserAction(userId: string, action: UserAction): Promise<{ ok: true; action: UserAction }> {
    const client = this.supabaseService.getClient();

    switch (action) {
      case 'ban': {
        // Prevent banning admins
        const { data: target } = await client
          .from('profiles')
          .select('is_admin')
          .eq('id', userId)
          .single();
        if (target?.is_admin) {
          throw new BadRequestException('Cannot ban an admin account');
        }
        // Ban for ~100 years (876_000h)
        const { error } = await client.auth.admin.updateUserById(userId, {
          ban_duration: '876000h',
        });
        if (error) throw error;
        break;
      }

      case 'unban': {
        const { error } = await client.auth.admin.updateUserById(userId, {
          ban_duration: 'none',
        });
        if (error) throw error;
        break;
      }

      case 'mark_bot':
      case 'unmark_bot': {
        const { error } = await client
          .from('profiles')
          .update({ is_bot: action === 'mark_bot' })
          .eq('id', userId);
        if (error) throw error;
        break;
      }

      case 'grant_pro': {
        // Grant Pro indefinitely (set tier=pro, expires far in the future).
        // The user can still cancel via Stripe portal — this is admin override.
        const farFuture = new Date();
        farFuture.setFullYear(farFuture.getFullYear() + 10);
        const { error } = await client
          .from('profiles')
          .update({
            subscription_tier: 'pro',
            subscription_expires_at: farFuture.toISOString(),
          })
          .eq('id', userId);
        if (error) throw error;
        break;
      }

      case 'revoke_pro': {
        // Revoke admin-granted Pro. Does not touch Stripe subscription —
        // if the user has a real Stripe sub, the next webhook will set it back.
        const { error } = await client
          .from('profiles')
          .update({
            subscription_tier: 'free',
            subscription_expires_at: null,
          })
          .eq('id', userId);
        if (error) throw error;
        break;
      }

      default:
        throw new BadRequestException(`Unknown action: ${action}`);
    }

    this.logger.log(`Admin action '${action}' executed on user ${userId}`);
    return { ok: true, action };
  }

  // ----------------------------------------------------------
  // Discount codes (admin CRUD)
  // ----------------------------------------------------------
  async listDiscountCodes() {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('discount_codes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  }

  async createDiscountCode(adminUserId: string, input: CreateDiscountCodeInput) {
    const code = (input.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
      throw new BadRequestException('El código solo puede contener letras, números, guion y guion bajo (3-32 caracteres).');
    }
    if (!Number.isInteger(input.granted_pro_days) || input.granted_pro_days <= 0 || input.granted_pro_days > 3650) {
      throw new BadRequestException('Los días Pro deben estar entre 1 y 3650.');
    }
    if (input.max_uses != null && (!Number.isInteger(input.max_uses) || input.max_uses <= 0)) {
      throw new BadRequestException('Los usos máximos deben ser un entero positivo o null.');
    }
    if (input.expires_at && Number.isNaN(Date.parse(input.expires_at))) {
      throw new BadRequestException('Fecha de expiración no válida.');
    }

    const { data, error } = await this.supabaseService
      .getClient()
      .from('discount_codes')
      .insert({
        code,
        description: input.description?.trim() || null,
        granted_pro_days: input.granted_pro_days,
        max_uses: input.max_uses ?? null,
        expires_at: input.expires_at ?? null,
        is_active: true,
        created_by: adminUserId,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') { // unique violation
        throw new ConflictException('Ya existe un código con ese nombre.');
      }
      throw error;
    }
    return data;
  }

  async setDiscountCodeActive(codeId: string, isActive: boolean) {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('discount_codes')
      .update({ is_active: isActive })
      .eq('id', codeId)
      .select()
      .single();
    if (error) throw error;
    if (!data) throw new NotFoundException('Código no encontrado.');
    return data;
  }

  async deleteDiscountCode(codeId: string) {
    const { error } = await this.supabaseService
      .getClient()
      .from('discount_codes')
      .delete()
      .eq('id', codeId);
    if (error) throw error;
    return { ok: true };
  }

  // ----------------------------------------------------------
  // Referral settings (app_settings.referral_settings)
  // ----------------------------------------------------------
  async getReferralSettings() {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('app_settings')
      .select('value, updated_at, updated_by')
      .eq('key', 'referral_settings')
      .maybeSingle();
    if (error) throw error;
    const value = data?.value ?? { trigger: 'on_signup', referrer_reward_days: 30, referee_reward_days: 30 };
    return { ...value, updated_at: data?.updated_at, updated_by: data?.updated_by };
  }

  async updateReferralSettings(adminUserId: string, input: {
    trigger?: 'on_signup' | 'on_pro_upgrade';
    referrer_reward_days?: number;
    referee_reward_days?: number;
  }) {
    if (input.trigger && !['on_signup', 'on_pro_upgrade'].includes(input.trigger)) {
      throw new BadRequestException('trigger debe ser on_signup o on_pro_upgrade');
    }
    if (input.referrer_reward_days != null && (!Number.isInteger(input.referrer_reward_days) || input.referrer_reward_days < 0 || input.referrer_reward_days > 3650)) {
      throw new BadRequestException('referrer_reward_days debe estar entre 0 y 3650');
    }
    if (input.referee_reward_days != null && (!Number.isInteger(input.referee_reward_days) || input.referee_reward_days < 0 || input.referee_reward_days > 3650)) {
      throw new BadRequestException('referee_reward_days debe estar entre 0 y 3650');
    }

    const current = await this.getReferralSettings();
    const next = {
      trigger:              input.trigger              ?? current.trigger,
      referrer_reward_days: input.referrer_reward_days ?? current.referrer_reward_days,
      referee_reward_days:  input.referee_reward_days  ?? current.referee_reward_days,
    };

    const { data, error } = await this.supabaseService
      .getClient()
      .from('app_settings')
      .upsert({
        key: 'referral_settings',
        value: next,
        description: 'Settings for the referral program',
        updated_at: new Date().toISOString(),
        updated_by: adminUserId,
      }, { onConflict: 'key' })
      .select()
      .single();
    if (error) throw error;
    return { ...next, updated_at: data?.updated_at, updated_by: data?.updated_by };
  }

  async getReferralStats() {
    const { data, error } = await this.supabaseService.getClient().rpc('get_referral_stats');
    if (error) throw error;
    return data;
  }

  async listReferrals(limit = 100) {
    const client = this.supabaseService.getClient();
    const { data, error } = await client
      .from('referrals')
      .select('id, referrer_id, referee_id, referral_code_used, status, referrer_reward_days, referee_reward_days, created_at, rewarded_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    if (!data || data.length === 0) return [];

    const ids = Array.from(new Set([...data.map((r) => r.referrer_id), ...data.map((r) => r.referee_id)]));
    const { data: profiles } = await client
      .from('profiles')
      .select('id, display_name, username')
      .in('id', ids);
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

    return data.map((r) => ({
      ...r,
      referrer: byId.get(r.referrer_id) || null,
      referee:  byId.get(r.referee_id)  || null,
    }));
  }

  async getCodeRedemptions(codeId: string) {
    const client = this.supabaseService.getClient();
    const { data, error } = await client
      .from('discount_code_redemptions')
      .select('id, user_id, pro_days_granted, previous_expires_at, new_expires_at, redeemed_at')
      .eq('code_id', codeId)
      .order('redeemed_at', { ascending: false });
    if (error) throw error;

    if (!data || data.length === 0) return [];

    // Enrich with profile basic info
    const ids = data.map((r) => r.user_id);
    const { data: profiles } = await client
      .from('profiles')
      .select('id, display_name, username')
      .in('id', ids);
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

    return data.map((r) => ({
      ...r,
      user: byId.get(r.user_id) || null,
    }));
  }

  // ----------------------------------------------------------
  // Announcements
  // ----------------------------------------------------------
  async listAnnouncements() {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  }

  async createAnnouncement(adminUserId: string, input: CreateAnnouncementInput) {
    if (!input.title?.trim() || input.title.length > 120) {
      throw new BadRequestException('El título es obligatorio (máx 120 caracteres).');
    }
    if (!input.body?.trim() || input.body.length > 500) {
      throw new BadRequestException('El cuerpo es obligatorio (máx 500 caracteres).');
    }
    const color = input.color ?? 'info';
    if (!['info', 'success', 'warning', 'danger'].includes(color)) {
      throw new BadRequestException('Color no válido.');
    }
    const tier = input.target_tier ?? 'all';
    if (!['all', 'free', 'pro', 'trial'].includes(tier)) {
      throw new BadRequestException('target_tier no válido.');
    }
    if (input.expires_at && Number.isNaN(Date.parse(input.expires_at))) {
      throw new BadRequestException('Fecha de expiración no válida.');
    }
    if (input.icon && input.icon.length > 8) {
      throw new BadRequestException('El icono debe ser corto (máx 8 caracteres, idealmente 1 emoji).');
    }

    const { data, error } = await this.supabaseService
      .getClient()
      .from('announcements')
      .insert({
        title: input.title.trim(),
        body: input.body.trim(),
        icon: input.icon?.trim() || null,
        color,
        cta_label: input.cta_label?.trim() || null,
        cta_url: input.cta_url?.trim() || null,
        target_tier: tier,
        target_country: input.target_country?.trim() || null,
        target_user_id: input.target_user_id || null,
        expires_at: input.expires_at || null,
        is_active: true,
        created_by: adminUserId,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  /**
   * Partial update of any editable announcement field. Pass only the keys
   * that change. Validates the same constraints as createAnnouncement when
   * the corresponding field is present.
   */
  async updateAnnouncement(id: string, input: Partial<CreateAnnouncementInput> & { is_active?: boolean }) {
    const update: Record<string, any> = {};

    if (input.title !== undefined) {
      const t = input.title.trim();
      if (!t || t.length > 120) {
        throw new BadRequestException('El título es obligatorio (máx 120 caracteres).');
      }
      update.title = t;
    }
    if (input.body !== undefined) {
      const b = input.body.trim();
      if (!b || b.length > 500) {
        throw new BadRequestException('El cuerpo es obligatorio (máx 500 caracteres).');
      }
      update.body = b;
    }
    if (input.color !== undefined) {
      if (!['info', 'success', 'warning', 'danger'].includes(input.color)) {
        throw new BadRequestException('Color no válido.');
      }
      update.color = input.color;
    }
    if (input.target_tier !== undefined) {
      if (!['all', 'free', 'pro', 'trial'].includes(input.target_tier)) {
        throw new BadRequestException('target_tier no válido.');
      }
      update.target_tier = input.target_tier;
    }
    if (input.expires_at !== undefined) {
      if (input.expires_at && Number.isNaN(Date.parse(input.expires_at))) {
        throw new BadRequestException('Fecha de expiración no válida.');
      }
      update.expires_at = input.expires_at || null;
    }
    if (input.icon !== undefined) {
      if (input.icon && input.icon.length > 8) {
        throw new BadRequestException('El icono debe ser corto (máx 8 caracteres).');
      }
      update.icon = input.icon?.trim() || null;
    }
    if (input.cta_label !== undefined) {
      update.cta_label = input.cta_label?.trim() || null;
    }
    if (input.cta_url !== undefined) {
      update.cta_url = input.cta_url?.trim() || null;
    }
    if (input.target_country !== undefined) {
      update.target_country = input.target_country?.trim() || null;
    }
    if (input.target_user_id !== undefined) {
      update.target_user_id = input.target_user_id || null;
    }
    if (input.is_active !== undefined) {
      update.is_active = input.is_active;
    }

    if (Object.keys(update).length === 0) {
      throw new BadRequestException('No hay campos para actualizar.');
    }

    const { data, error } = await this.supabaseService
      .getClient()
      .from('announcements')
      .update(update)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    if (!data) throw new NotFoundException('Anuncio no encontrado.');
    return data;
  }

  async deleteAnnouncement(id: string) {
    const { error } = await this.supabaseService
      .getClient()
      .from('announcements')
      .delete()
      .eq('id', id);
    if (error) throw error;
    return { ok: true };
  }

  async getAnnouncementStats(id: string) {
    const { data, error } = await this.supabaseService
      .getClient()
      .rpc('get_announcement_stats', { p_announcement_id: id });
    if (error) throw error;
    return data;
  }

  /**
   * List of users who have seen (dismissed or clicked) an announcement,
   * enriched with profile basic info. Most recent first.
   */
  async listAnnouncementViewers(id: string) {
    const client = this.supabaseService.getClient();
    const { data, error } = await client
      .from('announcement_dismissals')
      .select('user_id, dismissed_at, clicked_cta')
      .eq('announcement_id', id)
      .order('dismissed_at', { ascending: false });
    if (error) throw error;
    if (!data || data.length === 0) return [];

    const ids = data.map((d) => d.user_id);
    const { data: profiles } = await client
      .from('profiles')
      .select('id, display_name, username, avatar_url, is_admin, is_bot')
      .in('id', ids);
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

    return data.map((d) => ({
      ...d,
      user: byId.get(d.user_id) || null,
    }));
  }
}
