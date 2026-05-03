import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { User } from '../auth/user.decorator.js';
import { CodesService } from './codes.service.js';

@Controller('codes')
@UseGuards(AuthGuard)
export class CodesController {
  constructor(private readonly codesService: CodesService) {}

  @Post('redeem')
  async redeem(
    @User() user: { id: string },
    @Body() body: { code?: string },
  ) {
    return this.codesService.redeem(user.id, body?.code ?? '');
  }

  @Get('my-referral')
  async myReferral(@User() user: { id: string }) {
    return this.codesService.getMyReferralSummary(user.id);
  }
}
