import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, type Mock, mock, test } from "node:test";
import worker, { type Env } from "../src/index.ts";
import { FakeCache, installCache } from "./fake-cache.ts";
import { FakeKv } from "./fake-kv.ts";

const now = new Date("2026-12-27T11:25:00Z");
const fmi = readFileSync(`${import.meta.dirname}/fixtures/fmi.xml`, "utf8");
const prices = { prices: [{ price: 7.5, startDate: "2026-12-27T11:15:00Z" }] };
const forecast = readFileSync(
    `${import.meta.dirname}/fixtures/fmi-forecast.xml`,
    "utf8",
)
    .replaceAll("2026-12-30T", "2026-12-28T")
    .replaceAll("2026-12-29T", "2026-12-27T");
const isForecast = (url: URL) =>
    url.searchParams.get("storedquery_id")?.startsWith("fmi::forecast::");
const failure = () => new Response("Down", { status: 503 });

let logged: Mock<typeof console.error>;

/** Replaces the upstream APIs. */
function mockUpstream(
    weather: () => Response,
    price: () => Response,
    fmiForecast = () => new Response(forecast),
) {
    mock.timers.enable({ apis: ["Date"], now });
    logged = mock.method(console, "error", () => {});
    return mock.method(globalThis, "fetch", async (url: string | URL) => {
        const upstream = new URL(url);
        if (upstream.hostname === "api.porssisahko.net") {
            return price();
        }
        return isForecast(upstream) ? fmiForecast() : weather();
    });
}

const sha256 = (text: string) =>
    createHash("sha256").update(text).digest("hex");
let kv: FakeKv;
let env: Env;

/** Uses the token of the watch, unless told otherwise. */
const get = (path: string, init?: RequestInit<IncomingRequestCfProperties>) =>
    worker.fetch(
        new Request<unknown, IncomingRequestCfProperties>(
            `https://emface.example${path}`,
            { headers: { authorization: "Bearer watch-token" }, ...init },
        ),
        env,
        { waitUntil: () => {} },
    );

const postCar = (body: string, token = "car-token") =>
    get("/car", {
        method: "POST",
        body,
        headers: { authorization: `Bearer ${token}` },
    });

beforeEach(() => {
    mock.method(console, "warn", () => {});
    installCache(new FakeCache());
    kv = new FakeKv();
    env = {
        VERSION: { id: "abc-123", tag: "", timestamp: "2026-12-27T10:00:00Z" },
        CAR: kv,
        WATCH_TOKEN_SHA256: sha256("watch-token"),
        CAR_TOKEN_SHA256: sha256("car-token"),
    };
});

afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
});

test("returns the temperature, forecast and prices", async () => {
    mockUpstream(
        () => new Response(fmi),
        () => Response.json(prices),
    );
    const response = await get("/watch?location=60.90,26.94&prices=1");
    const data = await response.json();

    assert.partialDeepStrictEqual(data, {
        temperature: { temperature: 3.6, gust: 11.1, source: "fmi" },
        forecast: [
            {
                date: "2026-12-27",
                weather: "rain",
                min: 2.1,
                max: 4.03,
                place: "Tilkka",
            },
            {
                date: "2026-12-28",
                weather: "cloud",
                min: 1.62,
                max: 3.14,
                place: "Tilkka",
            },
        ],
        prices: { prices: [7.5] },
    });
});

test("returns the prices when the weather fails", async () => {
    mockUpstream(failure, () => Response.json(prices));
    const response = await get("/watch?location=60.90,26.94&prices=1");

    assert.equal(response.status, 200);
    assert.partialDeepStrictEqual(await response.json(), {
        temperature: null,
        noStation: false,
        prices: { prices: [7.5] },
    });
});

test("tells when there is no station nearby", async () => {
    mockUpstream(failure, failure);
    const response = await get("/watch?location=38.90,-94.80");

    assert.partialDeepStrictEqual(await response.json(), {
        temperature: null,
        noStation: true,
        forecast: [{ date: "2026-12-27" }],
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

test("rounds the location for the forecast and keeps it out of the logs", async () => {
    const upstream = mockUpstream(
        () => new Response(fmi),
        () => Response.json(prices),
        failure,
    );
    const response = await get("/watch?location=60.8749,26.9351");

    assert.partialDeepStrictEqual(await response.json(), {
        temperature: { temperature: 3.6 },
        forecast: null,
    });
    const url = upstream.mock.calls
        .map((call) => new URL(String(call.arguments[0])))
        .find(isForecast);
    assert.equal(url?.searchParams.get("latlon"), "60.87,26.94");
    assert.equal(url?.searchParams.get("starttime"), "2026-12-27T04:00:00Z");
    assert.equal(url?.searchParams.get("endtime"), "2026-12-28T19:00:00Z");
    const errors = logged.mock.calls
        .map((call) => String(call.arguments[1]))
        .join("\n");
    assert.match(errors, /opendata\.fmi\.fi\/wfs responded with 503/);
    assert.doesNotMatch(errors, /latlon|60\.8/);
});

test("fetches only what is asked for", async () => {
    const upstream = mockUpstream(failure, failure);
    const response = await get("/watch");

    assert.deepEqual(await response.json(), {
        temperature: null,
        noStation: false,
        forecast: null,
        prices: null,
    });
    assert.equal(upstream.mock.callCount(), 0);
});

test("rejects bad requests", async () => {
    assert.equal((await get("/watch?location=x")).status, 400);
    assert.equal((await get("/prices")).status, 404);
    assert.equal((await get("/watch", { method: "POST" })).status, 405);
});

test("needs the token of the watch", async () => {
    const upstream = mockUpstream(failure, failure);
    const path = "/watch?location=60.90,26.94&prices=1";
    const authorization = (value: string) => ({
        headers: { authorization: value },
    });

    assert.equal((await get(path, { headers: {} })).status, 401);
    for (const value of [
        "Bearer wrong",
        "Bearer car-token",
        "Bearer ",
        "watch-token",
        `Bearer ${env.WATCH_TOKEN_SHA256}`,
    ]) {
        assert.equal((await get(path, authorization(value))).status, 401);
    }
    delete env.WATCH_TOKEN_SHA256;
    assert.equal((await get(path)).status, 401);
    assert.equal(upstream.mock.callCount(), 0);
    // The front page is public.
    assert.equal((await get("/", { headers: {} })).status, 200);
});

test("returns the car for two hours after an update", async () => {
    mockUpstream(failure, failure);
    const response = await postCar('{"battery": 71.6, "locked": false}');

    assert.equal(response.status, 204);
    assert.partialDeepStrictEqual(await (await get("/watch")).json(), {
        car: {
            battery: 72,
            locked: false,
            time: now.getTime() / 1000,
            // The time of arrival, because the sender did not tell it.
            measuredAt: now.getTime() / 1000,
        },
    });
    mock.timers.tick(2 * 3600 * 1000);
    assert.doesNotMatch(await (await get("/watch")).text(), /"car"/);
});

test("tells when the car was measured", async () => {
    mockUpstream(failure, failure);
    const time = now.getTime() / 1000;
    const send = async (measuredAt: string | number) => {
        const body = JSON.stringify({ battery: 72, locked: true, measuredAt });
        assert.equal((await postCar(body)).status, 204, body);
        const { car }: { car?: unknown } = await (await get("/watch")).json();
        return car;
    };
    const car = { battery: 72, locked: true, time };

    // A sleeping car may not have been measured for days.
    assert.deepEqual(await send(time - 3 * 86400), {
        ...car,
        measuredAt: time - 3 * 86400,
    });
    assert.deepEqual(await send(new Date(now.getTime() - 60e3).toISOString()), {
        ...car,
        measuredAt: time - 60,
    });
    // The clock of the sender is a little ahead.
    assert.deepEqual(await send(time + 299), { ...car, measuredAt: time });
});

test("returns a car that was saved without the time of the measurement", async () => {
    mockUpstream(failure, failure);
    const car = { battery: 72, locked: true, time: now.getTime() / 1000 };
    await kv.put("car", JSON.stringify(car), { expirationTtl: 7200 });
    const { car: actual }: { car?: unknown } = await (
        await get("/watch")
    ).json();
    assert.deepEqual(actual, car);
});

test("returns the other data when the car fails", async () => {
    mockUpstream(failure, () => Response.json(prices));
    mock.method(kv, "get", async () => {
        throw new Error("KV is down");
    });
    const text = await (await get("/watch?prices=1")).text();

    assert.partialDeepStrictEqual(JSON.parse(text), {
        prices: { prices: [7.5] },
    });
    assert.doesNotMatch(text, /"car"/);
});

test("rejects bad updates of the car", async () => {
    mockUpstream(failure, failure);
    const good = '{"battery": 72, "locked": true}';
    assert.equal((await postCar(good, "watch-token")).status, 401);
    assert.equal((await get("/car")).status, 405);
    for (const body of [
        "",
        "{}",
        '{"battery": 72}',
        '{"locked": true}',
        '{"battery": "72", "locked": true}',
        '{"battery": 101, "locked": true}',
        '{"battery": 72, "locked": "off"}',
        '{"battery": 72, "locked": true, "measuredAt": null}',
        '{"battery": 72, "locked": true, "measuredAt": ""}',
        '{"battery": 72, "locked": true, "measuredAt": 0}',
        '{"battery": 72, "locked": true, "measuredAt": "unknown"}',
        '{"battery": 72, "locked": true, "measuredAt": "2020-01-01 12:00:00"}',
        `{"battery": 72, "locked": true, "measuredAt": ${now.getTime() / 1000 + 301}}`,
    ]) {
        assert.equal((await postCar(body)).status, 400, body);
    }
    assert.equal(kv.entries.size, 0);
});

test("tells the deployed version in every response", async () => {
    mockUpstream(failure, failure, failure);

    for (const path of ["/", "/watch", "/car", "/missing"]) {
        const response = await get(path);
        assert.equal(
            response.headers.get("x-emface-version"),
            "abc-123 2026-12-27T10:00:00Z",
        );
    }
});
