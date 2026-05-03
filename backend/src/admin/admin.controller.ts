import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { User } from '../auth/user.decorator.js';
import { AdminGuard } from './admin.guard.js';
import { AdminService, UserAction } from './admin.service.js';
import type { CreateDiscountCodeInput, CreateAnnouncementInput } from './admin.service.js';

const VALID_ACTIONS: UserAction[] = ['ban', 'unban', 'mark_bot', 'unmark_bot', 'grant_pro', 'revoke_pro'];
const VALID_TIERS = ['pro', 'trial', 'free'] as const;

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  async getOverview(
    @Query('days', new ParseIntPipe({ optional: true })) days?: number,
  ) {
    return this.adminService.getOverview(days ?? 30);
  }

  @Get('ai-usage')
  async getAiUsage(
    @Query('days', new ParseIntPipe({ optional: true })) days?: number,
  ) {
    return this.adminService.getAiUsage(days ?? 30);
  }

  @Get('users')
  async listUsers(
    @Query('search') search?: string,
    @Query('tier') tier?: string,
    @Query('country') country?: string,
    @Query('include_bots') includeBots?: string,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('page_size', new ParseIntPipe({ optional: true })) pageSize?: number,
  ) {
    if (tier && !VALID_TIERS.includes(tier as any)) {
      throw new BadRequestException(`Invalid tier. Must be one of: ${VALID_TIERS.join(', ')}`);
    }
    return this.adminService.listUsers({
      search: search?.trim() || undefined,
      tier: (tier as any) || undefined,
      country: country?.trim() || undefined,
      includeBots: includeBots === 'true',
      page,
      pageSize,
    });
  }

  @Get('users/:id')
  async getUser(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.getUserDetail(id);
  }

  @Post('users/:id/actions')
  async runUserAction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { action?: string },
  ) {
    const action = body?.action as UserAction;
    if (!action || !VALID_ACTIONS.includes(action)) {
      throw new BadRequestException(
        `Invalid action. Must be one of: ${VALID_ACTIONS.join(', ')}`,
      );
    }
    return this.adminService.runUserAction(id, action);
  }

  // -- Discount codes ---------------------------------------------------

  @Get('discount-codes')
  async listCodes() {
    return this.adminService.listDiscountCodes();
  }

  @Post('discount-codes')
  async createCode(
    @User() admin: { id: string },
    @Body() body: CreateDiscountCodeInput,
  ) {
    return this.adminService.createDiscountCode(admin.id, body);
  }

  @Patch('discount-codes/:id')
  async toggleCode(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: { is_active?: boolean },
  ) {
    if (typeof body?.is_active !== 'boolean') {
      throw new BadRequestException('is_active boolean required');
    }
    return this.adminService.setDiscountCodeActive(id, body.is_active);
  }

  @Delete('discount-codes/:id')
  async deleteCode(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.deleteDiscountCode(id);
  }

  @Get('discount-codes/:id/redemptions')
  async listCodeRedemptions(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.getCodeRedemptions(id);
  }

  // -- Referrals --------------------------------------------------------

  @Get('referral-settings')
  async getReferralSettings() {
    return this.adminService.getReferralSettings();
  }

  @Patch('referral-settings')
  async updateReferralSettings(
    @User() admin: { id: string },
    @Body() body: {
      trigger?: 'on_signup' | 'on_pro_upgrade';
      referrer_reward_days?: number;
      referee_reward_days?: number;
    },
  ) {
    return this.adminService.updateReferralSettings(admin.id, body || {});
  }

  @Get('referrals/stats')
  async getReferralStats() {
    return this.adminService.getReferralStats();
  }

  @Get('referrals')
  async listReferrals(
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.adminService.listReferrals(limit);
  }

  // -- Announcements ----------------------------------------------------

  @Get('announcements')
  async listAnnouncements() {
    return this.adminService.listAnnouncements();
  }

  @Post('announcements')
  async createAnnouncement(
    @User() admin: { id: string },
    @Body() body: CreateAnnouncementInput,
  ) {
    return this.adminService.createAnnouncement(admin.id, body);
  }

  @Patch('announcements/:id')
  async updateAnnouncement(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: Partial<CreateAnnouncementInput> & { is_active?: boolean },
  ) {
    if (!body || typeof body !== 'object' || Object.keys(body).length === 0) {
      throw new BadRequestException('Body required');
    }
    return this.adminService.updateAnnouncement(id, body);
  }

  @Delete('announcements/:id')
  async deleteAnnouncement(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.deleteAnnouncement(id);
  }

  @Get('announcements/:id/stats')
  async getAnnouncementStats(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.getAnnouncementStats(id);
  }

  @Get('announcements/:id/viewers')
  async listAnnouncementViewers(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.listAnnouncementViewers(id);
  }
}
