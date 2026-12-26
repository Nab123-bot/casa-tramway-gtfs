export async function apiGet<T>(
  path: string,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(`/api${path}`, { signal });
  const text = await response.text();
  let body: unknown = text;

  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      // Keep plain-text responses unchanged for HTTP error handling.
    }
  }

  if (!response.ok) {
    if (
      typeof body === 'object' &&
      body !== null &&
      'error' in body &&
      typeof body.error === 'string'
    ) {
      throw new Error(body.error);
    }

    throw new Error(
      typeof body === 'string' && body.trim()
        ? body
        : `Erreur HTTP ${response.status}`
    );
  }

  return body as T;
}