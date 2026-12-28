import assert from "node:assert/strict";
import { test } from "node:test";
import { FALLBACK_STATIONS } from "../src/fallback-stations.generated.ts";
import {
    distanceKm,
    nearestStations,
    parseLocation,
    pickRecent,
} from "../src/nearest.ts";

const utti = { lat: 60.9, lon: 26.94 };

test("finds the nearest stations in order", () => {
    const stations = nearestStations(utti, FALLBACK_STATIONS);
    const distances = stations.map((station) => distanceKm(utti, station));

    assert.equal(stations.length, 4);
    assert.equal(stations[0]?.id, "101191");
    assert.deepEqual(
        distances,
        distances.toSorted((a, b) => a - b),
    );
});

test("finds nothing far from Finland", () => {
    assert.deepEqual(
        nearestStations({ lat: 38.9, lon: -94.8 }, FALLBACK_STATIONS),
        [],
    );
});

test("measures distances", () => {
    const helsinki = { lat: 60.1699, lon: 24.9384 };
    const tampere = { lat: 61.4978, lon: 23.761 };
    assert.ok(Math.abs(distanceKm(helsinki, tampere) - 161) < 2);
});

test("skips stations without a recent observation", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    const seconds = now.getTime() / 1000;
    const stations = nearestStations(utti, FALLBACK_STATIONS);
    const old = { temperature: 1, gust: null, time: seconds - 7200 };
    const recent = { temperature: 2, gust: 5.1, time: seconds - 600 };

    assert.deepEqual(pickRecent(stations, [null, old, recent], now), {
        ...recent,
        station: stations[2]?.name,
        source: stations[2]?.source,
    });
    assert.equal(pickRecent(stations, [null, old], now), null);
});

test("validates locations", () => {
    assert.deepEqual(parseLocation("60.90,26.92"), { lat: 60.9, lon: 26.92 });
    assert.deepEqual(parseLocation("-5,-120.5"), { lat: -5, lon: -120.5 });

    for (const value of ["", "60.9", "x,y", "91,20", "60,181", "60,20,1"]) {
        assert.equal(parseLocation(value), undefined);
    }
});
