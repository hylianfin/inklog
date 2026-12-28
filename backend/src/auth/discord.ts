import type { OidcProviderConfig } from '@nestjs/authentication';

interface DiscordUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  email?: string | null;
  verified?: boolean;
}

export function discord(credentials: {
  clientId: string;
  clientSecret: string;
}): OidcProviderConfig {
  return {
    kind: 'oauth2',
    authorizationEndpoint: 'https://discord.com/oauth2/authorize',
    tokenEndpoint: 'https://discord.com/api/oauth2/token',
    userinfoEndpoint: 'https://discord.com/api/users/@me',
    scopes: ['identify', 'email'],
    ...credentials,
    profile(user: DiscordUser, { provider }) {
      if (typeof user?.id !== 'string') {
        throw new Error('unexpected Discord user');
      }
      return {
        provider,
        subject: user.id,
        email: user.email ?? undefined,
        emailVerified: user.verified === true,
        name: user.global_name ?? user.username,
        picture: user.avatar
          ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`
          : undefined,
        claims: { username: user.username },
      };
    },
  };
}
