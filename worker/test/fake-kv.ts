/** The parts of Workers KV that the Worker uses. */
export class FakeKv {
    readonly entries = new Map<string, { value: string; expires: number }>();

    async get(key: string, _type: "json"): Promise<unknown> {
        const entry = this.entries.get(key);
        return entry && Date.now() < entry.expires
            ? JSON.parse(entry.value)
            : null;
    }

    async put(
        key: string,
        value: string,
        { expirationTtl }: { expirationTtl: number },
    ): Promise<void> {
        this.entries.set(key, {
            value,
            expires: Date.now() + expirationTtl * 1000,
        });
    }
}
