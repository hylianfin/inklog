import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { AuditService } from '../audit/audit.service.js';
import { ApiKeyAuth } from './api-key-auth.provider.js';
import { SessionAuth } from './session-auth.provider.js';

/** Only for the website, like AccountController. */
@Authenticate({ providers: [SessionAuth] })
@Controller('auth/api-key')
export class ApiKeyController {
  constructor(
    private readonly apiKeyAuth: ApiKeyAuth,
    private readonly audit: AuditService,
  ) {}

  /** The player's one key. It's there from the first time they look. */
  @Get()
  show(@CurrentUser('id') userId: string) {
    return this.apiKeyAuth.keyOf(userId);
  }

  /** Swaps the key for a new one. The old one stops working right away. */
  @Post('reset')
  @HttpCode(200)
  async reset(@CurrentUser('id') userId: string) {
    const key = await this.apiKeyAuth.reset(userId);
    await this.audit.record('key-reset', userId);
    return key;
  }
}
