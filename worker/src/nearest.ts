import { STATIONS } from "./stations.generated.ts";
import {
    getTemperatures,
    type Observation,
    type Station,
} from "./temperatures.ts";

export interface StationInfo extends Station {
    name: string;
    lat: number;
    lon: number;
}

export interface Location {
    lat: number;
    lon: number;
}

export interface NearestTemperature extends Observation {
    station: string;
    source: Station["source"];
}

// The nearest station may be broken, so ask a few at the same time.
const CANDIDATES = 4;
const MAX_DISTANCE_KM = 100;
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

export function nearestStations(location: Location): StationInfo[] {
    return STATIONS.map((station) => ({
        station,
        distance: distanceKm(location, station),
    }))
        .filter(({ distance }) => distance <= MAX_DISTANCE_KM)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, CANDIDATES)
        .map(({ station }) => station);
}

/** The first of the observations, sorted by distance, that is recent. */
export function pickRecent(
    stations: StationInfo[],
    observations: (Observation | null)[],
    now: Date,
): NearestTemperature | null {
    const oldest = now.getTime() / 1000 - MAX_AGE_SECONDS;

    for (const [index, station] of stations.entries()) {
        const observation = observations[index];
        if (observation && observation.time >= oldest) {
            return {
                ...observation,
                station: station.name,
                source: station.source,
            };
        }
    }

    return null;
}

export async function getNearestTemperature(
    location: Location,
    now: Date,
): Promise<NearestTemperature | null> {
    const stations = nearestStations(location);
    return pickRecent(stations, await getTemperatures(stations, now), now);
}
