import { Controller, Get, Post, UseGuards } from '@nestjs/common';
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
}
