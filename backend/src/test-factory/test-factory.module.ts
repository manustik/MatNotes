import { Module } from '@nestjs/common';
import { TestFactoryController } from './test-factory.controller.js';
import { TestFactoryService } from './test-factory.service.js';
import { TestFactoryGuard } from './test-factory.guard.js';

@Module({
  controllers: [TestFactoryController],
  providers: [TestFactoryService, TestFactoryGuard],
})
export class TestFactoryModule {}
