import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

const E2E_ADMIN_ID = 'e2e0e2e0-0000-0000-0000-000000000001';
const E2E_USER_ID  = 'e2e0e2e0-0000-0000-0000-000000000002';
const E2E_USER_IDS = [E2E_ADMIN_ID, E2E_USER_ID];

const E2E_ADMIN_EMAIL = 'e2e-admin@matnotes.local';
const E2E_USER_EMAIL  = 'e2e-user@matnotes.local';
const E2E_PASSWORD    = 'REDACTED_TEST_PASSWORD';

/**
 * Resets the state of the e2e users between tests, plus deletes any
 * row created BY them (announcements, codes, etc.) during the
 * previous test run.
 *
 * Important: only deletes rows where created_by = e2e_admin_id, so
 * real production data is never touched.
 */
@Injectable()
export class TestFactoryService {
  private readonly logger = new Logger(TestFactoryService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async getCredentials() {
    return {
      admin: { email: E2E_ADMIN_EMAIL, password: E2E_PASSWORD, id: E2E_ADMIN_ID },
      user:  { email: E2E_USER_EMAIL,  password: E2E_PASSWORD, id: E2E_USER_ID  },
    };
  }

  async reset() {
    const c = this.supabase.getClient();
    const stats: Record<string, number> = {};

    // Wipe announcements created by the e2e admin (cascades to dismissals)
    const { data: anns, error: annErr } = await c
      .from('announcements')
      .delete()
      .eq('created_by', E2E_ADMIN_ID)
      .select('id');
    if (annErr) this.logger.warn(`announcements delete: ${annErr.message}`);
    stats.announcements_deleted = anns?.length ?? 0;

    // Wipe any dismissals the e2e user might have left from production-ish announcements
    const { data: dis, error: disErr } = await c
      .from('announcement_dismissals')
      .delete()
      .in('user_id', E2E_USER_IDS)
      .select('id');
    if (disErr) this.logger.warn(`dismissals delete: ${disErr.message}`);
    stats.dismissals_deleted = dis?.length ?? 0;

    // Wipe discount codes created by e2e admin (cascades to redemptions)
    const { data: codes, error: codeErr } = await c
      .from('discount_codes')
      .delete()
      .eq('created_by', E2E_ADMIN_ID)
      .select('id');
    if (codeErr) this.logger.warn(`codes delete: ${codeErr.message}`);
    stats.codes_deleted = codes?.length ?? 0;

    // Wipe any redemption the e2e user did against non-e2e codes
    const { data: reds, error: redErr } = await c
      .from('discount_code_redemptions')
      .delete()
      .in('user_id', E2E_USER_IDS)
      .select('id');
    if (redErr) this.logger.warn(`redemptions delete: ${redErr.message}`);
    stats.redemptions_deleted = reds?.length ?? 0;

    // Wipe referrals where e2e users participated
    const { data: refs, error: refErr } = await c
      .from('referrals')
      .delete()
      .or(`referrer_id.in.(${E2E_USER_IDS.join(',')}),referee_id.in.(${E2E_USER_IDS.join(',')})`)
      .select('id');
    if (refErr) this.logger.warn(`referrals delete: ${refErr.message}`);
    stats.referrals_deleted = refs?.length ?? 0;

    // Reset the e2e regular user back to free, no Pro, no trial
    const { error: profErr } = await c
      .from('profiles')
      .update({
        subscription_tier:        'free',
        subscription_expires_at:  null,
        trial_ends_at:            null,
      })
      .eq('id', E2E_USER_ID);
    if (profErr) this.logger.warn(`profile reset: ${profErr.message}`);

    // Make sure the admin profile keeps is_admin = true (in case a test toggled it somehow)
    const { error: adminErr } = await c
      .from('profiles')
      .update({ is_admin: true })
      .eq('id', E2E_ADMIN_ID);
    if (adminErr) this.logger.warn(`admin reset: ${adminErr.message}`);

    return { ok: true, stats };
  }
}
