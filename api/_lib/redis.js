// Minimal Upstash Redis REST client (no SDK): commands go over HTTPS with the integration's token, which only
// ever lives in server-side environment variables. Supports both names the Vercel Marketplace integration uses.
const env = () => ({
  url: process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN,
});

export const redisConfigured = () => Boolean(env().url && env().token);

// Keys are namespaced per Vercel environment, so preview tests never mix with production records.
export const key = (...parts) => ['nudge', 'study', 'v1', process.env.VERCEL_ENV ?? 'development', ...parts].join(':');

/**
 * Runs commands in one round trip. `atomic` uses MULTI/EXEC, so a write lands completely or not at all.
 * @param {(string | number)[][]} commands
 * @returns {Promise<unknown[]>}
 */
export async function redis(commands, { atomic = false } = {}) {
  const { url, token } = env();
  const response = await fetch(`${url.replace(/\/$/, '')}/${atomic ? 'multi-exec' : 'pipeline'}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands.map(command => command.map(String))),
  });
  if (!response.ok) throw new Error(`storage responded ${response.status}`);
  const results = await response.json();
  const failed = results.find(r => r && r.error);
  if (failed) throw new Error('storage command failed');
  return results.map(r => r.result);
}
