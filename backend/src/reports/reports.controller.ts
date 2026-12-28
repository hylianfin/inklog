import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { reportReasons } from '../database/schema.js';
import { ReportsService } from './reports.service.js';

const reportSchema = z.object({
  reason: z.enum(reportReasons),
  page: z.string().trim().min(1).max(500),
  message: z.string().trim().min(1).max(4000),
  name: z.string().trim().min(1).max(100).optional(),
  email: z.email().max(254).optional(),
});

@Controller('v1/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** Anyone can report something, without an account too. */
  @Authenticate({ optional: true })
  @Post()
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  create(
    @CurrentUser('id') userId: string | null,
    @Body({ schema: reportSchema }) report: z.infer<typeof reportSchema>,
  ) {
    return this.reports.create(report, userId ?? null);
  }
}
