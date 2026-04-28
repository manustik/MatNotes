import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { EmailService } from '../email/email.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly emailService: EmailService) {}

  @UseGuards(AuthGuard)
  @Post('bug')
  async submitBugReport(
    @Req() req: any,
    @Body() body: { description: string },
  ) {
    const user = req.user;
    await this.emailService.sendBugReport(
      user.email,
      user.id,
      body.description,
    );
    return { success: true };
  }
}
