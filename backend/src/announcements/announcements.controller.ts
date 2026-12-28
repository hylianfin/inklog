import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { AnnouncementsService } from './announcements.service.js';

@Public()
@Controller('v1/announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  /** The newest ones, for the front page. */
  @Get()
  latest() {
    return this.announcements.latest();
  }
}
