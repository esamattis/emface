import { z } from "zod/mini";
import { FALLBACK_STATIONS } from "./fallback-stations.generated.ts";
import { fetchStationList, type StationInfo } from "./station-list.ts";

// Only a key for the cache, on the domain of the Worker as Cloudflare
// recommends. Nothing is served from this address. Change the
// version when the stations are parsed differently, or the old list stays in
// use until the next refresh.
const CACHE_PATH = "/cache/stations-v2";
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
// Much longer than the refresh interval, so that an old list stays in use
// while the refreshes fail.
const KEEP_SECONDS = 30 * 24 * 60 * 60;

const cachedSchema = z.object({
    /** Unix milliseconds */
    fetchedAt: z.number(),
    stations: z.array(
        z.object({
            source: z.enum(["fmi", "road"]),
            id: z.string(),
            name: z.string(),
            lat: z.number(),
            lon: z.number(),
        }),
    ),
});

async function readCache(cacheKey: string) {
    try {
        const response = await caches.default.match(cacheKey);
        return response && cachedSchema.parse(await response.json());
    } catch (error) {
        console.error("Reading the cached stations failed", error);
        return;
    }
}

async function refreshCache(cacheKey: string, now: Date): Promise<void> {
    try {
        const stations = await fetchStationList();
        await caches.default.put(
            cacheKey,
            Response.json(
                { fetchedAt: now.getTime(), stations },
                { headers: { "cache-control": `max-age=${KEEP_SECONDS}` } },
            ),
        );
    } catch (error) {
        console.error("Refreshing the stations failed", error);
    }
}

/**
 * The cached station list, or the bundled fallback list if nothing is cached.
 * Never waits for a download: a missing or old list is refreshed in the
 * background for later requests.
 *
 * @param origin The address of the Worker, such as https://emface.example
 */
export async function getStations(
    origin: string,
    now: Date,
    waitUntil: (promise: Promise<unknown>) => void,
): Promise<StationInfo[]> {
    const cacheKey = `${origin}${CACHE_PATH}`;
    const cached = await readCache(cacheKey);

    if (!cached || now.getTime() - cached.fetchedAt > REFRESH_AFTER_MS) {
        waitUntil(refreshCache(cacheKey, now));
    }

    if (!cached) {
        console.warn("No cached stations, using the bundled fallback list");
        return FALLBACK_STATIONS;
    }

    return cached.stations;
}
