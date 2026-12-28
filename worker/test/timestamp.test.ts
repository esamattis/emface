import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTimestamp } from "../src/timestamp.ts";

const time = Date.UTC(2026, 11, 28, 15, 13, 0);

test("parses datetimes and Unix timestamps", () => {
    const cases: [string | number, number][] = [
        ["2026-12-28T15:13:00Z", time],
        ["2026-12-28t15:13:00z", time],
        ["2026-12-28T15:13Z", time],
        ["2026-12-28T17:13:00+02:00", time],
        ["2026-12-28T17:13:00+0200", time],
        ["2026-12-28T17:13:00+02", time],
        ["2026-12-28T11:43:00-03:30", time],
        ["2026-12-29T00:13:00+09:00", time],
        ["2026-12-28T15:13:00.123Z", time + 123],
        ["2026-12-28T15:13:00.5Z", time + 500],
        ["2026-12-28T15:13:00,123456789Z", time + 123],
        ["2026-12-28 15:13:00.123456+00:00", time + 123],
        ["2026-12-28 15:13:00 +0000", time],
        ["2026-12-28 15:13:00 UTC", time],
        [" 2026-12-28 15:13:00Z\n", time],
        ["Mon, 28 Dec 2026 15:13:00 GMT", time],
        ["28 Dec 2026 17:13:00 +0200", time],
        ["Tue, 1 Dec 2026 15:13 +0000", Date.UTC(2026, 11, 1, 15, 13)],
        ["2028-02-29T00:00:00Z", Date.UTC(2028, 1, 29)],
        [time / 1000, time],
        [time / 1000 + 0.5, time + 500],
        [time, time],
        [String(time / 1000), time],
        [`${time / 1000}.5`, time + 500],
        [String(time), time],
    ];
    for (const [value, expected] of cases) {
        assert.equal(parseTimestamp(value), expected, String(value));
    }
});

test("rejects other values", () => {
    for (const value of [
        "",
        "unknown",
        "None",
        "-1",
        "1e9",
        // No offset.
        "2026-12-28T15:13:00",
        "2026-12-28 15:13:00.123456",
        "28 Dec 2026 15:13:00",
        // No time.
        "2026-12-28",
        // The order of the day and month is not known.
        "12/11/2026 15:13:00Z",
        "2026-02-29T15:13:00Z",
        "2026-02-30T15:13:00Z",
        "31 Feb 2026 15:13:00 GMT",
        "2026-13-01T15:13:00Z",
        "28 Foo 2026 15:13:00 GMT",
        "2026-12-28T25:13:00Z",
        "2026-12-28T15:60:00Z",
        "2026-12-28T15:13:00+25:00",
        "2026-12-28T15:13:00 EET",
        "2026-12-28T15:13:00Z and more",
    ]) {
        assert.ok(Number.isNaN(parseTimestamp(value)), value);
    }
});
