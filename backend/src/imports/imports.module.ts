import { Module } from '@nestjs/common';
import { BattlesModule } from '../battles/battles.module.js';
import { ImportsController } from './imports.controller.js';
import { ImportsService } from './imports.service.js';
import { StatinkClient } from './statink.client.js';

@Module({
  imports: [BattlesModule],
  controllers: [ImportsController],
  providers: [ImportsService, StatinkClient],
})
export class ImportsModule {}
