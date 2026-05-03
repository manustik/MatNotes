import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { TestFactoryGuard } from './test-factory.guard.js';
import { TestFactoryService } from './test-factory.service.js';

@Controller('test/factory')
@UseGuards(TestFactoryGuard)
export class TestFactoryController {
  constructor(private readonly service: TestFactoryService) {}

  @Get('credentials')
  async credentials() {
    return this.service.getCredentials();
  }

  @Post('reset')
  async reset() {
    return this.service.reset();
  }

  @Post('announcement')
  async createAnnouncement(@Body() body: any) {
    return this.service.createAnnouncement(body);
  }

  @Post('user-profile')
  async setUserProfile(@Body() body: any) {
    return this.service.setUserProfile(body);
  }
}
