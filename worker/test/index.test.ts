import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, mock, test } from "node:test";
import worker from "../src/index.ts";

const now = new Date("2026-12-27T11:25:00Z");
const fmi = readFileSync(`${import.meta.dirname}/fixtures/fmi.xml`, "utf8");
const prices = { prices: [{ price: 7.5, startDate: "2026-12-27T11:15:00Z" }] };
const failure = () => new Response("Down", { status: 503 });

/** Replaces the upstream APIs. */
function mockUpstream(weather: () => Response, price: () => Response) {
    mock.timers.enable({ apis: ["Date"], now });
    mock.method(console, "error", () => {});
    return mock.method(globalThis, "fetch", async (url: string | URL) =>
        new URL(url).hostname === "api.porssisahko.net" ? price() : weather(),
    );
}

const get = (path: string, init?: RequestInit<IncomingRequestCfProperties>) =>
    worker.fetch(
        new Request<unknown, IncomingRequestCfProperties>(
            `https://emface.example${path}`,
            init,
        ),
    );

afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
});

test("returns the temperature and prices", async () => {
    mockUpstream(
        () => new Response(fmi),
        () => Response.json(prices),
    );
    const response = await get("/watch?location=60.90,26.94&prices=1");
    const data = await response.json();

    assert.partialDeepStrictEqual(data, {
        temperature: { temperature: 3.6, gust: 11.1, source: "fmi" },
        prices: { prices: [7.5] },
    });
});

test("returns the prices when the weather fails", async () => {
    mockUpstream(failure, () => Response.json(prices));
    const response = await get("/watch?location=60.90,26.94&prices=1");

    assert.equal(response.status, 200);
    assert.partialDeepStrictEqual(await response.json(), {
        temperature: null,
        prices: { prices: [7.5] },
    });
});

test("returns the temperature when the prices fail", async () => {
    mockUpstream(() => new Response(fmi), failure);
    const response = await get("/watch?location=60.90,26.94&prices=1");

    assert.equal(response.status, 200);
    assert.partialDeepStrictEqual(await response.json(), {
        temperature: { temperature: 3.6 },
        prices: null,
    });
});

test("fetches only what is asked for", async () => {
    const upstream = mockUpstream(failure, failure);
    const response = await get("/watch");

    assert.deepEqual(await response.json(), {
        temperature: null,
        prices: null,
    });
    assert.equal(upstream.mock.callCount(), 0);
});

test("rejects bad requests", async () => {
    assert.equal((await get("/watch?location=x")).status, 400);
    assert.equal((await get("/prices")).status, 404);
    assert.equal((await get("/watch", { method: "POST" })).status, 405);
});
