import { z } from "zod/mini";
import type { Station } from "./temperatures.ts";
import { fetchUpstream } from "./upstream.ts";

export interface StationInfo extends Station {
    name: string;
    lat: number;
    lon: number;
}

const FMI_URL =
    "https://opendata.fmi.fi/wfs/fin?service=WFS&version=2.0.0&request=GetFeature&storedquery_id=fmi::ef::stations&networkid=121";
const ROAD_URL = "https://tie.digitraffic.fi/api/weather/v1/stations";
const CACHE_SECONDS = 3600;

// Fewer than these means that a response was broken or incomplete.
const MIN_FMI_STATIONS = 100;
const MIN_ROAD_STATIONS = 300;

const roadStationsSchema = z.object({
    features: z.array(
        z.object({
            id: z.number(),
            geometry: z.object({
                coordinates: z.tuple([z.number(), z.number()], z.unknown()),
            }),
            properties: z.object({
                name: z.string(),
                collectionStatus: z.string(),
            }),
        }),
    ),
});

const round = (degrees: number) => Number(degrees.toFixed(4));

export function parseFmiStations(xml: string): StationInfo[] {
    return xml
        .split("<ef:EnvironmentalMonitoringFacility ")
        .slice(1)
        .flatMap((facility) => {
            const id = /stationcode\/fmisid">(\d+)</.exec(facility)?.[1];
            const name = /locationcode\/name">([^<]+)</.exec(facility)?.[1];
            const position = /<gml:pos>([^\s<]+) ([^\s<]+)/.exec(facility);
            const lat = Number(position?.[1]);
            const lon = Number(position?.[2]);

            if (!id || !name || Number.isNaN(lat) || Number.isNaN(lon)) {
                console.warn("Skipped an FMI station", id, name);
                return [];
            }

            return [
                { source: "fmi", id, name, lat: round(lat), lon: round(lon) },
            ];
        });
}

/**
 * "vt1_Espoo_Nupuri" -> "Espoo Nupuri". The road is kept when there is only a
 * town, because the town may have other stations: "vt9_Jyväskylä" ->
 * "Jyväskylä vt9". Airport runways have no road: "Jyväskylä_LA12" ->
 * "Jyväskylä LA12".
 */
export function roadStationName(name: string): string {
    const [first = "", ...rest] = name.split("_");
    const isRoad = /^(vt|kt|st|yt|mt)\d+$/i.test(first);

    if (isRoad && rest.length === 1) {
        return `${rest[0]} ${first}`;
    }

    // "Hki_Vantaa_LA15A" and "Tre_Pirkkala_LA06" have a more exact town too.
    const isExtra = isRoad || /^(TEST|Hki|Tre)$/.test(first);
    return (isExtra ? rest : [first, ...rest]).join(" ");
}

export function parseRoadStations(data: unknown): StationInfo[] {
    return roadStationsSchema
        .parse(data)
        .features.filter(
            ({ properties }) => properties.collectionStatus === "GATHERING",
        )
        .map(({ id, geometry, properties }) => ({
            source: "road",
            id: String(id),
            name: roadStationName(properties.name),
            lat: round(geometry.coordinates[1]),
            lon: round(geometry.coordinates[0]),
        }));
}

/** Downloads the current stations. Throws if either list looks incomplete. */
export async function fetchStationList(): Promise<StationInfo[]> {
    const [fmi, road] = await Promise.all([
        fetchUpstream(FMI_URL, CACHE_SECONDS).then(async (response) =>
            parseFmiStations(await response.text()),
        ),
        fetchUpstream(ROAD_URL, CACHE_SECONDS, {
            "Digitraffic-User": "emface",
        }).then(async (response) => parseRoadStations(await response.json())),
    ]);

    if (fmi.length < MIN_FMI_STATIONS || road.length < MIN_ROAD_STATIONS) {
        throw new Error(
            `Too few stations: ${fmi.length} FMI, ${road.length} road`,
        );
    }

    return [...fmi, ...road];
}
