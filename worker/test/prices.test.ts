import assert from "node:assert/strict";
import { test } from "node:test";
import { compactPrices, SLOT_MS } from "../src/prices.ts";

const now = new Date("2026-12-27T22:07:00Z");
const start = Date.parse("2026-12-27T22:00:00Z") / SLOT_MS;

test("drops past prices, sorts the rest and marks gaps", () => {
    const data = {
        prices: [
            { price: 0.319, startDate: "2026-12-27T22:45:00.000Z" },
            { price: -0.5, startDate: "2026-12-27T22:15:00.000Z" },
            { price: 0, startDate: "2026-12-27T22:00:00.000Z" },
            { price: 9, startDate: "2026-12-27T21:45:00.000Z" },
        ],
    };

    assert.deepEqual(compactPrices(data, now), {
        start,
        prices: [0, -0.5, null, 0.319],
    });
});

test("rejects bad and outdated responses", () => {
    const old = { price: 9, startDate: "2026-12-27T21:45:00.000Z" };

    assert.throws(() => compactPrices({ error: "x" }, now));
    assert.throws(() => compactPrices({ prices: [] }, now));
    assert.throws(() => compactPrices({ prices: [old] }, now));
});
