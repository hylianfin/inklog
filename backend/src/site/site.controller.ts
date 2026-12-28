import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { SiteService } from './site.service.js';

@Public()
@Controller('v1/site')
export class SiteController {
  constructor(private readonly site: SiteService) {}

  /** The message for everyone, and what is paused. */
  @Get()
  settings() {
    return this.site.settings();
  }
}
