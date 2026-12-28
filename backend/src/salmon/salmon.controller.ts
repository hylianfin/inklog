import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { PlayersService } from '../players/players.service.js';
import type { User } from '../users/user.js';
import {
  SalmonService,
  shiftListSchema,
  type ShiftListQuery,
} from './salmon.service.js';

@Controller('v1')
export class SalmonController {
  constructor(
    private readonly salmon: SalmonService,
    private readonly players: PlayersService,
  ) {}

  @Authenticate({ optional: true })
  @Get('players/:handle/shifts')
  async list(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: shiftListSchema }) query: ShiftListQuery,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.salmon.list(player.id, query);
  }

  @Authenticate({ optional: true })
  @Get('shifts/:id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() viewer: User | null,
  ) {
    return this.salmon.findOne(id, viewer?.id ?? null);
  }

  @Delete('shifts/:id')
  @HttpCode(204)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.salmon.remove(id, userId);
  }
}
