import { Module } from '@nestjs/common';
import { PlayersModule } from '../players/players.module.js';
import { SplashtagsModule } from '../splashtags/splashtags.module.js';
import { BattlesController } from './battles.controller.js';
import { BattlesService } from './battles.service.js';
import { StatinkUploadController } from './statink-upload.controller.js';

@Module({
  imports: [PlayersModule, SplashtagsModule],
  controllers: [BattlesController, StatinkUploadController],
  providers: [BattlesService],
  exports: [BattlesService],
})
export class BattlesModule {}
