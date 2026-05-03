import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

@Injectable()
export class AnnouncementsService {
  private readonly logger = new Logger(AnnouncementsService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async getActiveBanner(userId: string) {
    const { data, error } = await this.supabase.getClient().rpc('get_active_announcement_for_user', {
      p_user_id: userId,
    });
    if (error) {
      this.logger.error(`get_active_announcement_for_user error: ${error.message}`);
      return null;
    }
    return data; // null or jsonb
  }

  async listForUser(userId: string) {
    const { data, error } = await this.supabase.getClient().rpc('get_announcements_for_user', {
      p_user_id: userId,
    });
    if (error) {
      this.logger.error(`get_announcements_for_user error: ${error.message}`);
      throw new BadRequestException('No se pudieron cargar los anuncios.');
    }
    return data ?? [];
  }

  async recordEvent(userId: string, announcementId: string, kind: 'dismiss' | 'click') {
    if (!['dismiss', 'click'].includes(kind)) {
      throw new BadRequestException('kind debe ser dismiss o click');
    }
    const { data, error } = await this.supabase.getClient().rpc('record_announcement_event', {
      p_announcement_id: announcementId,
      p_user_id: userId,
      p_kind: kind,
    });
    if (error) {
      this.logger.error(`record_announcement_event error: ${error.message}`);
      throw new BadRequestException('No se pudo registrar el evento.');
    }
    return data;
  }
}
