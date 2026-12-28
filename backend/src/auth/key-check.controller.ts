import { Controller, Get } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { AcceptsApiKey, ApiKeyAuth } from './api-key-auth.provider.js';

/** Lets an uploader check its key before it sends anything. */
@AcceptsApiKey()
@Authenticate({ providers: [ApiKeyAuth] })
@Controller('v3/key')
export class KeyCheckController {
  /** A key that doesn't work never gets here: it's refused with a 401. */
  @Get()
  check(@CurrentUser() { handle, displayName }: User) {
    return { valid: true, player: { handle, displayName } };
  }
}
