import { Controller, Get, Post, Query, Req, Res } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AcceptsApiKey } from '../auth/api-key-auth.provider.js';
import type { Env } from '../config/env.js';
import { SiteService } from '../site/site.service.js';
import { BattlesService } from './battles.service.js';
import { olderBattleInputSchemas } from './older-battle-input.js';
import { readUpload } from './read-upload.js';

const knownSchema = z.object({
  /** stat.ink sends whole battles without it. No uploader needs those. */
  only: z.literal('splatnet_number'),
  count: z.coerce.number().int().min(1).max(1000).default(50),
});

/**
 * The part of stat.ink's API for Splatoon 2 that splatnet2statink uses, with the
 * same paths and answers.
 */
@AcceptsApiKey()
@Throttle({ default: { limit: 600, ttl: 60_000 } })
@Controller('v2')
export class Splatoon2UploadController {
  constructor(
    private readonly battles: BattlesService,
    private readonly config: ConfigService<Env, true>,
    private readonly site: SiteService,
  ) {}

  /** Answers with a header only, like stat.ink. */
  @Post('battle')
  async upload(
    @CurrentUser('id') userId: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.site.refuseWhileUploadsPaused();
    const { data, isTest } = await readUpload(
      request,
      olderBattleInputSchemas['splatoon-2'],
    );
    if (isTest) {
      response.status(200);
      return { validate: true };
    }
    const battle = await this.battles.insertOne(userId, 'upload', data);
    const origin = this.config.get('WEB_ORIGIN', { infer: true });
    response
      .status(201)
      .location(new URL(`/battle/${battle.id}`, origin).href)
      .set('X-Battle-Id', battle.id);
  }

  @Get('user-battle')
  known(
    @CurrentUser('id') userId: string,
    @Query({ schema: knownSchema }) { count }: z.infer<typeof knownSchema>,
  ) {
    return this.battles.recentSplatnetNumbers(userId, count);
  }
}
