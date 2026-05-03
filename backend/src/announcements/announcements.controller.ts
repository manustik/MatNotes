import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { User } from '../auth/user.decorator.js';
import { AnnouncementsService } from './announcements.service.js';

@Controller('announcements')
@UseGuards(AuthGuard)
export class AnnouncementsController {
  constructor(private readonly service: AnnouncementsService) {}

  @Get('active')
  async getActive(@User() user: { id: string }) {
    return this.service.getActiveBanner(user.id);
  }

  @Get()
  async list(@User() user: { id: string }) {
    return this.service.listForUser(user.id);
  }

  @Post(':id/dismiss')
  async dismiss(
    @User() user: { id: string },
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.recordEvent(user.id, id, 'dismiss');
  }

  @Post(':id/click')
  async click(
    @User() user: { id: string },
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.recordEvent(user.id, id, 'click');
  }
}
