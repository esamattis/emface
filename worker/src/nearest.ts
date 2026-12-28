import type { StationInfo } from "./station-list.ts";
import {
    getTemperatures,
    type Observation,
    type Station,
} from "./temperatures.ts";

export interface Location {
    lat: number;
    lon: number;
}

export interface NearestTemperature extends Observation {
    station: string;
    source: Station["source"];
    /** Kilometers from the location, to the nearest meter. */
    distance: number;
}

export interface NearbyStation extends StationInfo {
    /** Kilometers */
    distance: number;
}

// The nearest station may be broken, so ask a few at the same time, and the
// next few if none of them has a fresh observation.
const BATCH_SIZE = 4;
const MAX_CANDIDATES = 2 * BATCH_SIZE;
// The watch face also says this distance, see drawNoStation in EmfaceView.mc.
const MAX_DISTANCE_KM = 100;
// The watch shows older observations as late, with a yellow dot.
const FRESH_SECONDS = 40 * 60;
const MAX_AGE_SECONDS = 3600;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Accurate enough for comparing stations within Finland. */
export function distanceKm(from: Location, to: Location): number {
    const x =
        radians(to.lon - from.lon) * Math.cos(radians((from.lat + to.lat) / 2));
    const y = radians(to.lat - from.lat);
    return 6371 * Math.hypot(x, y);
}

/** Parses "60.90,26.92". Returns undefined if it is not valid. */
export function parseLocation(value: string): Location | undefined {
    const match = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(value);
    const lat = Number(match?.[1]);
    const lon = Number(match?.[2]);

    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) {
        return;
    }

    return { lat, lon };
}

export function nearestStations(
    location: Location,
    all: StationInfo[],
): NearbyStation[] {
    return all
        .map((station) => ({
            ...station,
            distance: distanceKm(location, station),
        }))
        .filter(({ distance }) => distance <= MAX_DISTANCE_KM)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, MAX_CANDIDATES);
}

/** The first of the observations, sorted by distance, that is new enough. */
function pickNearest(
    stations: NearbyStation[],
    observations: (Observation | null)[],
    now: Date,
    maxAgeSeconds: number,
): NearestTemperature | null {
    const oldest = now.getTime() / 1000 - maxAgeSeconds;

    for (const [index, station] of stations.entries()) {
        const observation = observations[index];
        if (observation && observation.time >= oldest) {
            return {
                ...observation,
                station: station.name,
                source: station.source,
                distance: Number(station.distance.toFixed(3)),
            };
        }
    }

    return null;
}

/**
 * Takes the result of nearestStations. From the nearest station with a fresh observation, or if there is none, from
 * the nearest one that is not too old.
 */
export async function getNearestTemperature(
    stations: NearbyStation[],
    now: Date,
): Promise<NearestTemperature | null> {
    const observations: (Observation | null)[] = [];

    for (let start = 0; start < stations.length; start += BATCH_SIZE) {
        const batch = stations.slice(start, start + BATCH_SIZE);
        observations.push(...(await getTemperatures(batch, now)));

        const fresh = pickNearest(stations, observations, now, FRESH_SECONDS);
        if (fresh) {
            return fresh;
        }
    }

    return pickNearest(stations, observations, now, MAX_AGE_SECONDS);
}
