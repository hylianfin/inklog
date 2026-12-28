import { Module } from '@nestjs/common';
import { SplashtagsController } from './splashtags.controller.js';
import { SplashtagsService } from './splashtags.service.js';

@Module({
  controllers: [SplashtagsController],
  providers: [SplashtagsService],
  exports: [SplashtagsService],
})
export class SplashtagsModule {}
