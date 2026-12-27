import assert from "node:assert/strict";
import { test } from "node:test";
import {
    compactPrices,
    MAX_FUTURE_SLOTS,
    PAST_SLOTS,
    SLOT_MS,
} from "../src/prices.ts";

const now = new Date("2026-12-27T22:07:00Z");
const current = Date.parse("2026-12-27T22:00:00Z") / SLOT_MS;

test("sorts the prices and marks gaps", () => {
    const data = {
        prices: [
            { price: 0.319, startDate: "2026-12-27T22:45:00.000Z" },
            { price: -0.5, startDate: "2026-12-27T22:15:00.000Z" },
            { price: 0, startDate: "2026-12-27T22:00:00.000Z" },
            { price: 9, startDate: "2026-12-27T21:45:00.000Z" },
        ],
    };

    assert.deepEqual(compactPrices(data, now), {
        start: current - 1,
        prices: [9, 0, -0.5, null, 0.319],
    });
});

test("keeps the prices of the past 12 hours", () => {
    const prices = Array.from({ length: 100 }, (_, index) => ({
        price: index,
        startDate: new Date((current - 90 + index) * SLOT_MS).toISOString(),
    }));
    const result = compactPrices({ prices }, now);

    assert.equal(result.start, current - PAST_SLOTS);
    assert.equal(result.prices[PAST_SLOTS], 90);
    assert.equal(result.prices.length, PAST_SLOTS + 10);
});

test("limits the length when a date is wrong", () => {
    const prices = [
        { price: 1, startDate: "2026-12-27T22:00:00.000Z" },
        { price: 2, startDate: "2036-12-27T22:00:00.000Z" },
    ];

    assert.equal(
        compactPrices({ prices }, now).prices.length,
        MAX_FUTURE_SLOTS + 1,
    );
});

test("rejects bad and outdated responses", () => {
    const old = { price: 9, startDate: "2026-12-27T21:45:00.000Z" };

    assert.throws(() => compactPrices({ error: "x" }, now));
    assert.throws(() => compactPrices({ prices: [] }, now));
    assert.throws(() => compactPrices({ prices: [old] }, now));
});
