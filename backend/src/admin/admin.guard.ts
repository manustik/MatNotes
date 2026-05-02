import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

/**
 * Must run AFTER AuthGuard. Reads request.user (set by AuthGuard)
 * and verifies that profile.is_admin is true.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private supabaseService: SupabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as { id?: string } | undefined;

    if (!user?.id) {
      throw new ForbiddenException('Authentication required');
    }

    const { data, error } = await this.supabaseService
      .getClient()
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (error || !data?.is_admin) {
      throw new ForbiddenException('Admin access required');
    }

    return true;
  }
}
