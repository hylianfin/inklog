import { Controller, Get, Post, Put, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AcceptsApiKey } from '../auth/api-key-auth.provider.js';
import type { Env } from '../config/env.js';
import { SiteService } from '../site/site.service.js';
import { battleInputSchema } from './battle-input.js';
import { BattlesService } from './battles.service.js';
import { readUpload, uploadedAt } from './read-upload.js';

/**
 * The part of stat.ink's API that uploaders such as s3s and s3si.ts use, with
 * the same paths and answers. Pointing one at InkLog only takes changing
 * https://stat.ink to InkLog's address.
 */
@AcceptsApiKey()
@Throttle({ default: { limit: 600, ttl: 60_000 } })
@Controller('v3')
export class StatinkUploadController {
  constructor(
    private readonly battles: BattlesService,
    private readonly config: ConfigService<Env, true>,
    private readonly site: SiteService,
  ) {}

  @Post('battle')
  async upload(
    @CurrentUser('id') userId: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.site.refuseWhileUploadsPaused();
    const { data, isTest } = await readUpload(request, battleInputSchema);
    if (isTest) {
      response.status(200);
      return { valid: true };
    }
    const battle = await this.battles.insertOne(userId, 'upload', data);
    const origin = this.config.get('WEB_ORIGIN', { infer: true });
    const url = new URL(`/battle/${battle.id}`, origin).href;
    response.status(201).location(url);
    return {
      id: battle.id,
      url,
      uuid: battle.clientUuid,
      created_at: uploadedAt(battle.createdAt),
    };
  }

  @Put('battle')
  replace(
    @CurrentUser('id') userId: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.upload(userId, request, response);
  }

  @Get('s3s/uuid-list')
  uuids(@CurrentUser('id') userId: string) {
    return this.battles.recentClientUuids(userId);
  }
}
