import {
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { AdminOnly } from './admin-only.js';
import { AdminService } from './admin.service.js';

const playersSchema = z.object({
  search: z.string().trim().max(254).default(''),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
const logSchema = z.object({
  notable: z.stringbool().default(false),
  before: z.coerce.number().int().min(1).optional(),
});
const importsSchema = z.object({ failed: z.stringbool().default(false) });

@AdminOnly()
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('overview')
  overview() {
    return this.admin.overview();
  }

  @Get('daily')
  daily() {
    return this.admin.daily();
  }

  @Get('players')
  players(
    @Query({ schema: playersSchema })
    { search, page }: z.infer<typeof playersSchema>,
  ) {
    return this.admin.players(search, page);
  }

  /** By handle, so that the admin pages have readable addresses. */
  @Get('players/:handle')
  player(@Param('handle') handle: string) {
    return this.admin.player(handle);
  }

  @Get('imports')
  imports(
    @Query({ schema: importsSchema })
    { failed }: z.infer<typeof importsSchema>,
  ) {
    return this.admin.imports(failed);
  }

  @Get('log')
  log(
    @Query({ schema: logSchema })
    { notable, before }: z.infer<typeof logSchema>,
  ) {
    return this.admin.log(notable, before);
  }

  /** Logs them out of every browser and app. */
  @Delete('players/:id/sessions')
  @HttpCode(204)
  signOut(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.admin.signOut(admin, id);
  }

  /** Takes away the name they picked, their bio and their picture. */
  @Delete('players/:id/profile')
  @HttpCode(204)
  resetProfile(
    @CurrentUser() admin: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.admin.resetProfile(admin, id);
  }

  @Put('players/:id/suspension')
  @HttpCode(204)
  suspend(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.admin.suspend(admin, id);
  }

  @Delete('players/:id/suspension')
  @HttpCode(204)
  restore(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.admin.restore(admin, id);
  }

  @Delete('players/:id')
  @HttpCode(204)
  remove(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.admin.remove(admin, id);
  }
}
