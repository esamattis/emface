import { z } from "zod/mini";
import { fetchUpstream } from "./upstream.ts";

const CACHE_SECONDS = 120;
const MAX_STATIONS = 5;

export interface Station {
    source: "fmi" | "road";
    id: string;
}

export interface Observation {
    /** °C */
    temperature: number;
    /** Unix seconds */
    time: number;
}

/** Parses "fmi:101191,road:5004". Returns undefined if it is not valid. */
export function parseStations(value: string | null): Station[] | undefined {
    const stations = (value ?? "").split(",").map((part) => {
        const match = /^(fmi|road):(\d{1,8})$/.exec(part);
        const id = match?.[2];
        if (!match || !id) {
            return;
        }

        const source = match[1] === "fmi" ? "fmi" : "road";
        return { source, id } satisfies Station;
    });
    const valid = stations.filter((station) => station !== undefined);

    if (valid.length !== stations.length || valid.length > MAX_STATIONS) {
        return;
    }

    return valid;
}

/** Latest temperature in a "timevaluepair" response of FMI. */
export function parseFmiTemperature(xml: string): Observation | undefined {
    const points = xml.matchAll(
        /<wml2:time>([^<]+)<\/wml2:time>\s*<wml2:value>([^<]+)<\/wml2:value>/g,
    );
    let latest: Observation | undefined;

    for (const [, time = "", value = ""] of points) {
        const observation = {
            temperature: Number(value),
            time: Date.parse(time) / 1000,
        };
        // Missing measurements are "NaN".
        const valid =
            Number.isFinite(observation.temperature) &&
            Number.isFinite(observation.time);

        if (valid && observation.time > (latest?.time ?? 0)) {
            latest = observation;
        }
    }

    return latest;
}

const roadStationSchema = z.object({ sensorValues: z.array(z.unknown()) });

// ILMA is the air temperature.
const airTemperatureSchema = z.object({
    name: z.literal("ILMA"),
    measuredTime: z.iso.datetime(),
    value: z.number(),
});

export function parseRoadTemperature(data: unknown): Observation | undefined {
    for (const sensor of roadStationSchema.parse(data).sensorValues) {
        const result = airTemperatureSchema.safeParse(sensor);
        if (result.success) {
            return {
                temperature: result.data.value,
                time: Math.floor(Date.parse(result.data.measuredTime) / 1000),
            };
        }
    }

    return;
}

async function fetchFmi(id: string, now: Date) {
    // Whole 10 minutes, so that requests within them share the cache.
    const interval = 10 * 60 * 1000;
    const start = Math.floor(now.getTime() / interval) * interval - 7_200_000;

    const url = new URL("https://opendata.fmi.fi/wfs?request=getFeature");
    url.searchParams.set(
        "storedquery_id",
        "fmi::observations::weather::timevaluepair",
    );
    url.searchParams.set("fmisid", id);
    url.searchParams.set("parameters", "t2m");
    url.searchParams.set("starttime", new Date(start).toISOString());

    const response = await fetchUpstream(url, CACHE_SECONDS);
    return parseFmiTemperature(await response.text());
}

async function fetchRoad(id: string) {
    const response = await fetchUpstream(
        `https://tie.digitraffic.fi/api/weather/v1/stations/${id}/data`,
        CACHE_SECONDS,
        { "Digitraffic-User": "weather-relay" },
    );
    return parseRoadTemperature(await response.json());
}

/** Results are in the order of the stations. Null if a station has no data. */
export async function getTemperatures(
    stations: Station[],
    now: Date,
): Promise<(Observation | null)[]> {
    return Promise.all(
        stations.map(async ({ source, id }) => {
            try {
                const observation =
                    source === "fmi"
                        ? await fetchFmi(id, now)
                        : await fetchRoad(id);
                return observation ?? null;
            } catch (error) {
                // One broken station must not hide the others.
                console.error(`Station ${source}:${id} failed`, error);
                return null;
            }
        }),
    );
}
