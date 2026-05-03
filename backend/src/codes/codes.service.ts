import {
  BadRequestException,
  Injectable,
  Logger,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

export type RedeemKind = 'discount' | 'referral';

export interface RedeemDiscountResult {
  ok: true;
  kind: 'discount';
  granted_days: number;
  new_expires_at: string;
  was_pro: boolean;
}

export interface RedeemReferralResult {
  ok: true;
  kind: 'referral';
  status: 'pending' | 'rewarded';
  referrer_username: string | null;
  granted_days?: number;
}

export type RedeemResult = RedeemDiscountResult | RedeemReferralResult;

const ALREADY_PRO_MESSAGE =
  'Ya tienes Pro activo. No se pueden acumular cupones — espera a que termine tu suscripción actual.';

const DISCOUNT_ERRORS: Record<string, string> = {
  inactive:     'El código está desactivado.',
  expired:      'El código ha expirado.',
  exhausted:    'El código ha alcanzado el límite de usos.',
  already_used: 'Ya has canjeado este código.',
  already_pro:  ALREADY_PRO_MESSAGE,
  invalid_user: 'Sesión no válida.',
};

const REFERRAL_ERRORS: Record<string, string> = {
  self_referral: 'No puedes usar tu propio código de referido.',
  already_used:  'Ya has usado un código de referido.',
  already_pro:   ALREADY_PRO_MESSAGE,
  invalid_user:  'Sesión no válida.',
};

@Injectable()
export class CodesService {
  private readonly logger = new Logger(CodesService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Tries to redeem the code as a discount code first. If the discount
   * RPC returns 'not_found', tries it as a referral code. This lets the
   * user paste either kind into the same input.
   */
  async redeem(userId: string, rawCode: string): Promise<RedeemResult> {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code || code.length < 3 || code.length > 32) {
      throw new BadRequestException('Código no válido.');
    }

    const client = this.supabase.getClient();

    // 1) try as discount
    const { data: discount, error: discountErr } = await client.rpc('redeem_discount_code', {
      p_code: code,
      p_user_id: userId,
    });

    if (discountErr) {
      this.logger.error(`redeem_discount_code RPC error: ${discountErr.message}`);
      throw new BadRequestException('No se pudo canjear el código.');
    }

    if (discount?.ok === true) {
      return { kind: 'discount', ...discount } as RedeemDiscountResult;
    }

    // discount returned ok=false. If the reason is something other than
    // 'not_found', this code is unambiguously a (failed) discount — bail.
    if (discount && discount.error && discount.error !== 'not_found') {
      const message = DISCOUNT_ERRORS[discount.error] || 'No se pudo canjear el código.';
      if (discount.error === 'already_used') throw new ConflictException(message);
      throw new BadRequestException(message);
    }

    // 2) not_found as discount → try as referral
    const { data: referral, error: referralErr } = await client.rpc('apply_referral_code', {
      p_code: code,
      p_user_id: userId,
    });

    if (referralErr) {
      this.logger.error(`apply_referral_code RPC error: ${referralErr.message}`);
      throw new BadRequestException('No se pudo canjear el código.');
    }

    if (referral?.ok === true) {
      return { kind: 'referral', ...referral } as RedeemReferralResult;
    }

    if (referral?.error === 'not_found') {
      throw new NotFoundException('El código no existe.');
    }

    const reason = String(referral?.error || 'unknown');
    const message = REFERRAL_ERRORS[reason] || 'No se pudo canjear el código.';
    if (reason === 'already_used') throw new ConflictException(message);
    throw new BadRequestException(message);
  }

  /**
   * Returns the calling user's referral summary (their code + stats).
   */
  async getMyReferralSummary(userId: string) {
    const { data, error } = await this.supabase.getClient().rpc('get_my_referral_summary', {
      p_user_id: userId,
    });
    if (error) {
      this.logger.error(`get_my_referral_summary RPC error: ${error.message}`);
      throw new BadRequestException('No se pudo obtener el resumen de referidos.');
    }
    return data;
  }
}
