import {
  Body,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { battleListSchema } from '../battles/battle-filters.js';
import { splashtagSchema } from '../splashtags/splashtags.controller.js';
import type { User } from '../users/user.js';
import { AdminOnly } from './admin-only.js';
import { ModerationService } from './moderation.service.js';

const battlesSchema = z.object({
  player: z.string().trim().max(40).default(''),
  written: z.stringbool().default(false),
  cursor: battleListSchema.shape.cursor,
});
const reportsSchema = z.object({ open: z.stringbool().default(true) });
const outcomeSchema = z.object({ outcome: z.string().trim().min(1).max(2000) });
const siteSchema = z
  .object({
    notice: z.string().trim().min(1).max(300).nullable(),
    signUpsPaused: z.boolean(),
    uploadsPaused: z.boolean(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'nothing to change');

@AdminOnly()
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('battles')
  battles(
    @Query({ schema: battlesSchema }) query: z.infer<typeof battlesSchema>,
  ) {
    return this.moderation.listBattles(query);
  }

  @Delete('battles/:id')
  @HttpCode(204)
  removeBattle(
    @CurrentUser() admin: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.moderation.removeBattle(admin, id);
  }

  @Delete('battles/:id/note')
  @HttpCode(204)
  removeNote(
    @CurrentUser() admin: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.moderation.removeNote(admin, id);
  }

  @Get('hidden')
  hidden() {
    return this.moderation.hiddenNames();
  }

  @Put('hidden')
  @HttpCode(204)
  hide(
    @CurrentUser() admin: User,
    @Body({ schema: splashtagSchema }) name: z.infer<typeof splashtagSchema>,
  ) {
    return this.moderation.hideName(admin, name);
  }

  @Delete('hidden')
  @HttpCode(204)
  show(
    @CurrentUser() admin: User,
    @Body({ schema: splashtagSchema }) name: z.infer<typeof splashtagSchema>,
  ) {
    return this.moderation.showName(admin, name);
  }

  @Get('reports')
  reports(
    @Query({ schema: reportsSchema }) { open }: z.infer<typeof reportsSchema>,
  ) {
    return this.moderation.listReports(open);
  }

  @Put('reports/:id/outcome')
  @HttpCode(204)
  close(
    @CurrentUser() admin: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: outcomeSchema })
    { outcome }: z.infer<typeof outcomeSchema>,
  ) {
    return this.moderation.settleReport(admin, id, outcome);
  }

  @Delete('reports/:id/outcome')
  @HttpCode(204)
  reopen(@CurrentUser() admin: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.moderation.settleReport(admin, id, null);
  }

  @Patch('site')
  site(
    @CurrentUser() admin: User,
    @Body({ schema: siteSchema }) changes: z.infer<typeof siteSchema>,
  ) {
    return this.moderation.changeSite(admin, changes);
  }
}
