import {
  BadRequestException,
  Injectable,
  Logger,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

export interface RedeemResult {
  ok: true;
  granted_months: number;
  new_expires_at: string;
  was_pro: boolean;
}

const ERROR_MESSAGES: Record<string, string> = {
  not_found:    'El código no existe.',
  inactive:     'El código está desactivado.',
  expired:      'El código ha expirado.',
  exhausted:    'El código ha alcanzado el límite de usos.',
  already_used: 'Ya has canjeado este código.',
  invalid_user: 'Sesión no válida.',
};

@Injectable()
export class CodesService {
  private readonly logger = new Logger(CodesService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Redeems a discount code for the given user. Validation happens inside
   * the SQL RPC (atomic + race-safe). The backend trusts the userId because
   * AuthGuard already verified the JWT before this is called.
   */
  async redeem(userId: string, rawCode: string): Promise<RedeemResult> {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code || code.length < 3 || code.length > 32) {
      throw new BadRequestException('Código no válido.');
    }

    const { data, error } = await this.supabase.getClient().rpc('redeem_discount_code', {
      p_code: code,
      p_user_id: userId,
    });

    if (error) {
      this.logger.error(`redeem_discount_code RPC error: ${error.message}`);
      throw new BadRequestException('No se pudo canjear el código.');
    }

    if (!data || typeof data !== 'object') {
      throw new BadRequestException('Respuesta inesperada del servidor.');
    }

    if (data.ok !== true) {
      const reason = String(data.error || 'unknown');
      const message = ERROR_MESSAGES[reason] || 'No se pudo canjear el código.';
      if (reason === 'already_used') throw new ConflictException(message);
      if (reason === 'not_found')    throw new NotFoundException(message);
      throw new BadRequestException(message);
    }

    return data as RedeemResult;
  }
}
