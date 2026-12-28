import { z } from 'zod';

const blankToUndefined = (value: unknown) => (value === '' ? undefined : value);

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    /**
     * Where this server listens. By default only the web app on the same
     * machine reaches it. In a container it has to be 0.0.0.0.
     */
    HOST: z.preprocess(blankToUndefined, z.string().default('127.0.0.1')),
    /** Where players open InkLog. The web app forwards /api to this server. */
    WEB_ORIGIN: z.url().default('http://localhost:3000'),
    /** Express "trust proxy": which proxies may set the client's IP address. */
    TRUST_PROXY: z.string().default('loopback'),
    DATABASE_URL: z
      .string()
      .min(1, 'set it to your Supabase connection string'),
    /**
     * Supabase's CA certificate, to verify the database's identity: the path to
     * it, or its text where there's no file, as on Vercel.
     */
    DATABASE_CA_CERT: z.preprocess(blankToUndefined, z.string().optional()),
    /** Signs the access tokens of apps: `openssl rand -base64 48` makes one. */
    JWT_SECRET: z.preprocess(blankToUndefined, z.string().min(32).optional()),
    /**
     * Every player's uploader key is made from it, so it has to stay the same.
     * `openssl rand -base64 48` makes one.
     */
    API_KEY_SECRET: z
      .string('set it to a long random text, and never change it')
      .min(32),
    DISCORD_CLIENT_ID: z.preprocess(blankToUndefined, z.string().optional()),
    DISCORD_CLIENT_SECRET: z.preprocess(
      blankToUndefined,
      z.string().optional(),
    ),
  })
  .refine(
    (env) => !env.DISCORD_CLIENT_ID === !env.DISCORD_CLIENT_SECRET,
    'set both DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET, or neither',
  )
  .refine((env) => env.NODE_ENV !== 'production' || env.JWT_SECRET, {
    path: ['JWT_SECRET'],
    message: 'needed in production',
  })
  .refine(
    (env) =>
      env.NODE_ENV !== 'production' || env.WEB_ORIGIN.startsWith('https://'),
    { path: ['WEB_ORIGIN'], message: 'has to be https in production' },
  );

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
