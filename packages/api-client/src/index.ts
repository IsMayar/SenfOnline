// Temporary foundation contract; generated OpenAPI types replace this in M0.
export type Health = { status: 'UP' };
export async function checkHealth(baseUrl: string, signal?: AbortSignal): Promise<Health> {
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/v1/health`, { signal });
  if (!response.ok) throw new Error(`API health check failed: ${response.status}`);
  const result: unknown = await response.json();
  if (typeof result !== 'object' || result === null || !('status' in result) || result.status !== 'UP') {
    throw new Error('Unexpected API health response');
  }
  return { status: 'UP' };
}

export { NativeAuthClient, NativeAuthError, type Account, type Profile, type Session } from './native-auth.ts';
