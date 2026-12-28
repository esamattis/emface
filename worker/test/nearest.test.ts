import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { FALLBACK_STATIONS } from "../src/fallback-stations.generated.ts";
import {
    distanceKm,
    getNearestTemperature,
    nearestStations,
    parseLocation,
} from "../src/nearest.ts";
import type { StationInfo } from "../src/station-list.ts";

const utti = { lat: 60.9, lon: 26.94 };

test("finds the nearest stations in order", () => {
    const stations = nearestStations(utti, FALLBACK_STATIONS);
    const distances = stations.map((station) => distanceKm(utti, station));

    assert.equal(stations.length, 8);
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

const now = new Date("2026-12-27T12:00:00Z");

/** Road stations 1, 2, 3... with 1 being the nearest. */
const roadStations = (count: number): StationInfo[] =>
    Array.from({ length: count }, (_, index) => ({
        source: "road",
        id: String(index + 1),
        name: `Road ${index + 1}`,
        lat: utti.lat + (index + 1) / 100,
        lon: utti.lon,
    }));

/** Gets the temperature when the stations have observations of these ages. */
async function nearestWithAges(count: number, ages: Record<string, number>) {
    mock.method(console, "error", () => {});
    const upstream = mock.method(globalThis, "fetch", async (url: string) => {
        const id = /stations\/(\d+)\/data/.exec(url)?.[1] ?? "";
        const minutes = ages[id];
        if (minutes === undefined) {
            return new Response("Down", { status: 503 });
        }
        const measuredTime = new Date(
            now.getTime() - minutes * 60_000,
        ).toISOString();
        return Response.json({
            sensorValues: [{ name: "ILMA", measuredTime, value: 1.5 }],
        });
    });
    const temperature = await getNearestTemperature(
        nearestStations(utti, roadStations(count)),
        now,
    );
    return {
        station: temperature?.station,
        distance: temperature?.distance,
        requests: upstream.mock.callCount(),
    };
}

afterEach(() => {
    mock.restoreAll();
});

test("uses the nearest station with a fresh observation", async () => {
    assert.deepEqual(await nearestWithAges(9, { 1: 10, 2: 1 }), {
        station: "Road 1",
        distance: 1.112,
        requests: 4,
    });
    // The first one is broken and the second one is late.
    assert.deepEqual(await nearestWithAges(9, { 2: 55, 3: 39, 4: 1 }), {
        station: "Road 3",
        distance: 3.336,
        requests: 4,
    });
});

test("tries the next stations when the nearest ones are not fresh", async () => {
    assert.deepEqual(await nearestWithAges(9, { 2: 55, 6: 5 }), {
        station: "Road 6",
        distance: 6.672,
        requests: 8,
    });
    assert.deepEqual(await nearestWithAges(3, {}), {
        station: undefined,
        distance: undefined,
        requests: 3,
    });
});

test("uses a late observation when no station has a fresh one", async () => {
    assert.deepEqual(await nearestWithAges(9, { 1: 61, 3: 55, 6: 45, 9: 1 }), {
        station: "Road 3",
        distance: 3.336,
        requests: 8,
    });
    assert.deepEqual(await nearestWithAges(9, { 1: 61 }), {
        station: undefined,
        distance: undefined,
        requests: 8,
    });
});

test("validates locations", () => {
    assert.deepEqual(parseLocation("60.90,26.92"), { lat: 60.9, lon: 26.92 });
    assert.deepEqual(parseLocation("60.890625,26.921875"), {
        lat: 60.890625,
        lon: 26.921875,
    });
    assert.deepEqual(parseLocation("-5,-120.5"), { lat: -5, lon: -120.5 });

    for (const value of ["", "60.9", "x,y", "91,20", "60,181", "60,20,1"]) {
        assert.equal(parseLocation(value), undefined);
    }
});
