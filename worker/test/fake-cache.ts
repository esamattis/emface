/** The parts of Cloudflare's cache that the Worker uses. */
export class FakeCache {
    readonly entries = new Map<string, string>();

    async match(key: string): Promise<Response | undefined> {
        const body = this.entries.get(key);
        return body === undefined ? undefined : new Response(body);
    }

    async put(key: string, response: Response): Promise<void> {
        this.entries.set(key, await response.text());
    }
}

export function installCache(cache: FakeCache): void {
    Object.defineProperty(globalThis, "caches", {
        value: { default: cache },
        configurable: true,
    });
}
