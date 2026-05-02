import {
  Controller,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { AdminGuard } from './admin.guard.js';
import { AdminService } from './admin.service.js';

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('ai-usage')
  async getAiUsage(
    @Query('days', new ParseIntPipe({ optional: true })) days?: number,
  ) {
    return this.adminService.getAiUsage(days ?? 30);
  }
}
