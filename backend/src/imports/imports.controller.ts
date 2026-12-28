import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { z } from 'zod';
import { CURRENT_GAME } from '../catalog/catalog.js';
import type { Import } from '../database/schema.js';
import { AuditService } from '../audit/audit.service.js';
import { readBody } from '../read-body.js';
import { SiteService } from '../site/site.service.js';
import { ImportsService } from './imports.service.js';

const TYPE = 'application/octet-stream';

const token = z
  .string()
  .trim()
  .regex(/^[\w-]{20,100}$/, 'not a stat.ink API token');
/**
 * Not the first game: stat.ink's API can't prove whose battles of it are whose,
 * and its file has all of them.
 */
const apiImportSchema = z.union([
  z.object({ game: z.literal('splatoon-2'), token }),
  z.object({
    game: z.literal(CURRENT_GAME).default(CURRENT_GAME),
    screenName: z
      .string()
      .trim()
      .regex(/^@?\w{1,30}$/, 'not a stat.ink screen name')
      .transform((name) => name.replace('@', '')),
    token,
  }),
]);

/** An import runs in the background: ask for it again to follow it. */
@Controller('v1/imports')
export class ImportsController {
  constructor(
    private readonly imports: ImportsService,
    private readonly audit: AuditService,
    private readonly site: SiteService,
  ) {}

  /** The body is the file, as it was downloaded from stat.ink. */
  @Post('statink/file')
  @HttpCode(202)
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  async file(@CurrentUser('id') userId: string, @Req() request: Request) {
    if (!request.is(TYPE)) {
      throw new UnsupportedMediaTypeException(`Send the file as ${TYPE}`);
    }
    await this.site.refuseWhileUploadsPaused();
    const file = await readBody(request, 64);
    if (file.length === 0) {
      throw new BadRequestException('That file is empty');
    }
    const job = await this.imports.startFile(userId, file);
    await this.audit.record('import-started', userId, { from: 'file' });
    return toView(job);
  }

  @Post('statink/api')
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  async api(
    @CurrentUser('id') userId: string,
    @Body({ schema: apiImportSchema })
    input: z.infer<typeof apiImportSchema>,
  ) {
    await this.site.refuseWhileUploadsPaused();
    const job =
      input.game === 'splatoon-2'
        ? await this.imports.startSplatoon2Api(userId, input.token)
        : await this.imports.startApi(userId, input.screenName, input.token);
    await this.audit.record('import-started', userId, { from: 'stat.ink' });
    return toView(job);
  }

  @Get()
  async list(@CurrentUser('id') userId: string) {
    return (await this.imports.list(userId)).map(toView);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return toView(await this.imports.findOne(id, userId));
  }
}

const toView = ({ userId: _, updatedAt: __, ...job }: Import) => job;
