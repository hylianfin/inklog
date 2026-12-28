import { Controller, Get, Post, Put, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AcceptsApiKey } from '../auth/api-key-auth.provider.js';
import { readUpload, uploadedAt } from '../battles/read-upload.js';
import type { Env } from '../config/env.js';
import { SiteService } from '../site/site.service.js';
import { shiftInputSchema } from './salmon-input.js';
import { SalmonService } from './salmon.service.js';

/** Like StatinkUploadController, for Salmon Run. */
@AcceptsApiKey()
@Throttle({ default: { limit: 600, ttl: 60_000 } })
@Controller('v3/salmon')
export class StatinkSalmonController {
  constructor(
    private readonly salmon: SalmonService,
    private readonly config: ConfigService<Env, true>,
    private readonly site: SiteService,
  ) {}

  @Post()
  async upload(
    @CurrentUser('id') userId: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.site.refuseWhileUploadsPaused();
    const { data, isTest } = await readUpload(request, shiftInputSchema);
    if (isTest) {
      response.status(200);
      return { valid: true };
    }
    const shift = await this.salmon.insert(userId, data);
    const origin = this.config.get('WEB_ORIGIN', { infer: true });
    const url = new URL(`/salmon-run/${shift.id}`, origin).href;
    response.status(201).location(url);
    return {
      id: shift.id,
      url,
      uuid: shift.clientUuid,
      created_at: uploadedAt(shift.createdAt),
    };
  }

  @Put()
  replace(
    @CurrentUser('id') userId: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.upload(userId, request, response);
  }

  @Get('uuid-list')
  uuids(@CurrentUser('id') userId: string) {
    return this.salmon.recentClientUuids(userId);
  }
}
