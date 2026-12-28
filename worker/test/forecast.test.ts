import assert from "node:assert/strict";
import { test } from "node:test";
import { compactForecast, summarize } from "../src/forecast.ts";

const dates = ["2026-12-27", "2026-12-28"];

/** Cloudy, except for the given weather codes by local hour. */
function response(codes: Record<string, number> = {}) {
    const time = dates.flatMap((date) =>
        Array.from(
            { length: 24 },
            (_, hour) => `${date}T${String(hour).padStart(2, "0")}:00`,
        ),
    );
    return {
        utc_offset_seconds: 7200,
        hourly: {
            time,
            weather_code: time.map((hour) => codes[hour.slice(0, 13)] ?? 3),
        },
        daily: {
            time: dates,
            temperature_2m_min: [-15.2, 1.9],
            temperature_2m_max: [-8.1, 3.7],
        },
    };
}

const weather = (codes: Record<string, number>, now: string) =>
    compactForecast(response(codes), new Date(now)).map((day) => day.weather);

test("summarizes the weather codes", () => {
    assert.equal(summarize([0, 1, 1, 3]), "sun");
    assert.equal(summarize([0, 2, 3, 45]), "cloud");
    assert.equal(summarize([0, 0, 0, 51]), "rain");
    assert.equal(summarize([3, 82]), "rain");
    assert.equal(summarize([3, 95]), "rain");
    assert.equal(summarize([0, 0, 73]), "snow");
    assert.equal(summarize([3, 86]), "snow");
    assert.equal(summarize([61, 71]), "sleet");
});

test("returns today and tomorrow", () => {
    assert.deepEqual(
        compactForecast(
            response({ "2026-12-28T12": 61 }),
            new Date("2026-12-27T11:25:00Z"),
        ),
        [
            { date: "2026-12-27", weather: "cloud", min: -15.2, max: -8.1 },
            { date: "2026-12-28", weather: "rain", min: 1.9, max: 3.7 },
        ],
    );
});

test("ignores the night and the hours that have passed", () => {
    const codes = {
        "2026-12-27T03": 61,
        "2026-12-27T13": 71,
        "2026-12-28T23": 61,
    };
    // 13:25 and 14:00 in local time.
    assert.deepEqual(weather(codes, "2026-12-27T11:25:00Z"), ["snow", "cloud"]);
    assert.deepEqual(weather(codes, "2026-12-27T12:00:00Z"), [
        "cloud",
        "cloud",
    ]);
});

test("drops yesterday from a cached response", () => {
    // 00:10 on the 28th in local time.
    assert.deepEqual(
        compactForecast(response(), new Date("2026-12-27T22:10:00Z")).map(
            ({ date }) => date,
        ),
        ["2026-12-28"],
    );
});

test("rejects an unexpected response", () => {
    assert.throws(() => compactForecast({ error: true }, new Date()));
});
