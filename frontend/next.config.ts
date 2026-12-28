import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Pages may only load what's listed here. Scripts written into a page have to
// be allowed: Next.js puts its own there, and pages are built ahead of time.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // Profile pictures of people who log in with Discord.
  "img-src 'self' data: blob: https://cdn.discordapp.com",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nobody can put Inklog in a frame, and trick people into clicking there.
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      // The API sets its own.
      source: "/((?!api/).*)",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
        // Browsers ignore it without https, as on localhost.
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ],
    },
  ],
  // The browser only talks to this site, so the login cookie stays on it.
  rewrites: async () => [
    {
      source: "/api/:path*",
      destination: `${process.env.API_URL ?? "http://localhost:3001"}/api/:path*`,
    },
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
