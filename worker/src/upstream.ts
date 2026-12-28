/** Fetches from a public API, keeping the response in Cloudflare's cache. */
export async function fetchUpstream(
    url: string | URL,
    cacheSeconds: number,
    headers: Record<string, string> = {},
    timeoutMs = 10_000,
): Promise<Response> {
    const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
        cf: {
            cacheEverything: true,
            cacheTtlByStatus: { "200-299": cacheSeconds, "300-599": 0 },
        },
    });

    if (!response.ok) {
        // Without the query, because it may have the location and errors are logged.
        const { origin, pathname } = new URL(url);
        throw new Error(
            `${origin}${pathname} responded with ${response.status}`,
        );
    }

    return response;
}
