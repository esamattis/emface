import { z } from "zod/mini";
import { fetchUpstream } from "./upstream.ts";

const PRICES_URL = "https://api.porssisahko.net/v2/latest-prices.json";
export const SLOT_MS = 15 * 60 * 1000;

const latestPricesSchema = z.object({
    prices: z.array(
        z.object({ price: z.number(), startDate: z.iso.datetime() }),
    ),
});

export interface CompactPrices {
    /** Number of 15 minute periods from the Unix epoch to the first price. */
    start: number;
    /** c/kWh with VAT, one for every 15 minutes. Null if missing. */
    prices: (number | null)[];
}

/** Drops past prices and the repeated dates, which are too much for the watch. */
export function compactPrices(data: unknown, now: Date): CompactPrices {
    const { prices } = latestPricesSchema.parse(data);
    const start = Math.floor(now.getTime() / SLOT_MS);
    const bySlot = new Map(
        prices.map(({ price, startDate }) => [
            Math.floor(Date.parse(startDate) / SLOT_MS),
            price,
        ]),
    );
    const last = Math.max(...bySlot.keys());

    if (last < start) {
        throw new Error("The price response has no current prices");
    }

    return {
        start,
        prices: Array.from(
            { length: last - start + 1 },
            (_, index) => bySlot.get(start + index) ?? null,
        ),
    };
}

export async function getPrices(now: Date): Promise<CompactPrices> {
    // Short, so that tomorrow's prices are not hidden after they are published.
    const response = await fetchUpstream(PRICES_URL, 60);
    return compactPrices(await response.json(), now);
}
