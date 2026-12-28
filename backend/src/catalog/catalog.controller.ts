import { Controller, Get, Header, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { z } from 'zod';
import { catalogs, CURRENT_GAME, games } from './catalog.js';

const catalogSchema = z.object({ game: z.enum(games).default(CURRENT_GAME) });

/** Names for the keys the rest of the API uses. */
@Public()
@Controller('v1/catalog')
export class CatalogController {
  @Get()
  @Header('Cache-Control', 'public, max-age=3600')
  all(
    @Query({ schema: catalogSchema }) { game }: z.infer<typeof catalogSchema>,
  ) {
    return catalogs[game];
  }
}
