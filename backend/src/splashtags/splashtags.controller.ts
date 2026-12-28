import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { z } from 'zod';
import { SplashtagsService } from './splashtags.service.js';

const searchSchema = z.object({ search: z.string().trim().max(40) });
// The same limits as a player in an uploaded battle.
export const splashtagSchema = z.object({
  name: z.string().min(1).max(32),
  number: z.string().regex(/^[0-9a-zA-Z]{1,32}$/),
});

/** Players as the game names them, on InkLog or not. */
@Public()
@Controller('v1/splashtags')
export class SplashtagsController {
  constructor(private readonly splashtags: SplashtagsService) {}

  @Get()
  search(
    @Query({ schema: searchSchema }) { search }: z.infer<typeof searchSchema>,
  ) {
    return this.splashtags.search(search);
  }

  /** In the query: a name can hold any character, a slash included. */
  @Get('profile')
  profile(
    @Query({ schema: splashtagSchema })
    splashtag: z.infer<typeof splashtagSchema>,
  ) {
    return this.splashtags.profile(splashtag);
  }
}
