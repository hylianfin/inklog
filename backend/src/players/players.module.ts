import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { PlayersService } from './players.service.js';

@Module({
  imports: [UsersModule],
  providers: [PlayersService],
  exports: [PlayersService],
})
export class PlayersModule {}
