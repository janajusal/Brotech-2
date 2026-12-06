export type AppBindings = Cloudflare.Env & {
  DATABASE_URL?: string;
  SESSION_SECRET?: string;
  PUBLIC_SITE_URL?: string;
  NEON_LOCAL_HTTP_ENDPOINT?: string;
};
