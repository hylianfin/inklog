import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { catalogData } from './catalog.data.js';

/** Names for the keys the rest of the API uses. */
@Public()
@Controller('v1/catalog')
export class CatalogController {
  @Get()
  @Header('Cache-Control', 'public, max-age=3600')
  all() {
    return catalogData;
  }
}
