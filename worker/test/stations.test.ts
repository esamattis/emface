import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { FALLBACK_STATIONS } from "../src/fallback-stations.generated.ts";
import { roadStationName } from "../src/station-list.ts";
import { getStations } from "../src/stations.ts";
import { FakeCache, installCache } from "./fake-cache.ts";

const start = new Date("2026-12-27T12:00:00Z");
const hoursLater = (hours: number) =>
    new Date(start.getTime() + hours * 3_600_000);

const fmiXml = (count: number) =>
    Array.from(
        { length: count },
        (_, index) => `<ef:EnvironmentalMonitoringFacility gml:id="x">
<gml:identifier codeSpace="http://xml.fmi.fi/namespace/stationcode/fmisid">${index}</gml:identifier>
<gml:name codeSpace="http://xml.fmi.fi/namespace/locationcode/name">Fmi ${index}</gml:name>
<gml:pos>60.123456 25.5 </gml:pos>`,
    ).join("");

const road = {
    features: Array.from({ length: 301 }, (_, id) => ({
        id,
        geometry: { coordinates: [24.5, 61.5, 0] },
        properties: {
            name: "vt1_Espoo_Nupuri",
            collectionStatus: id === 0 ? "REMOVED_TEMPORARILY" : "GATHERING",
        },
    })),
};

function mockUpstream(fmi: () => Response) {
    return mock.method(globalThis, "fetch", async (url: string | URL) =>
        new URL(url).hostname === "opendata.fmi.fi"
            ? fmi()
            : Response.json(road),
    );
}

/** Also waits for the refresh in the background. */
async function get(now: Date) {
    const background: Promise<unknown>[] = [];
    const stations = await getStations(
        "https://emface.example",
        now,
        (promise) => {
            background.push(promise);
        },
    );
    await Promise.all(background);
    return stations;
}

beforeEach(() => {
    installCache(new FakeCache());
    mock.method(console, "warn", () => {});
    mock.method(console, "error", () => {});
});

afterEach(() => {
    mock.restoreAll();
});

test("uses the fallback list only until the stations are cached", async () => {
    const upstream = mockUpstream(() => new Response(fmiXml(100)));

    assert.equal(await get(start), FALLBACK_STATIONS);

    const stations = await get(hoursLater(1));
    assert.equal(stations.length, 400);
    assert.deepEqual(stations[0], {
        source: "fmi",
        id: "0",
        name: "Fmi 0",
        lat: 60.1235,
        lon: 25.5,
    });
    assert.deepEqual(stations[100], {
        source: "road",
        id: "1",
        name: "Espoo Nupuri",
        lat: 61.5,
        lon: 24.5,
    });
    assert.equal(upstream.mock.callCount(), 2);
});

test("refreshes a list that is over a day old", async () => {
    let count = 100;
    mockUpstream(() => new Response(fmiXml(count)));
    await get(start);
    count = 101;

    assert.equal((await get(hoursLater(25))).length, 400);
    assert.equal((await get(hoursLater(26))).length, 401);
});

test("keeps the old list when a refresh fails or is incomplete", async () => {
    let response = () => new Response(fmiXml(100));
    mockUpstream(() => response());
    await get(start);

    response = () => new Response("Down", { status: 503 });
    await get(hoursLater(25));
    response = () => new Response(fmiXml(5));
    await get(hoursLater(26));

    assert.equal((await get(hoursLater(27))).length, 400);
});

test("uses the fallback list when the cache is broken", async () => {
    mockUpstream(() => new Response("Down", { status: 503 }));
    const cache = new FakeCache();
    cache.match = async () => new Response("{}");
    installCache(cache);

    assert.equal(await get(start), FALLBACK_STATIONS);
});

test("names road stations so that they can be told apart", () => {
    const names = {
        vt1_Espoo_Nupuri: "Espoo Nupuri",
        vt9_Jyväskylä: "Jyväskylä vt9",
        Kt81_Rovaniemi_Juotasniemi: "Rovaniemi Juotasniemi",
        Jyväskylä_LA12: "Jyväskylä LA12",
        Åland_Eckerö: "Åland Eckerö",
        Hki_Vantaa_LA15A: "Vantaa LA15A",
    };

    for (const [name, expected] of Object.entries(names)) {
        assert.equal(roadStationName(name), expected);
    }
});
