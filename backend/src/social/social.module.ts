import { Module } from '@nestjs/common';
import { BattlesModule } from '../battles/battles.module.js';
import { PlayersModule } from '../players/players.module.js';
import { SplashtagsModule } from '../splashtags/splashtags.module.js';
import { StatsModule } from '../stats/stats.module.js';
import { UsersModule } from '../users/users.module.js';
import { PlayersController } from './players.controller.js';
import { TeamsController } from './teams.controller.js';
import { TeamsService } from './teams.service.js';

@Module({
  imports: [
    BattlesModule,
    PlayersModule,
    SplashtagsModule,
    StatsModule,
    UsersModule,
  ],
  controllers: [PlayersController, TeamsController],
  providers: [TeamsService],
})
export class SocialModule {}
