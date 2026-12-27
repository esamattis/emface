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
    /** m/s, null if the station does not measure wind */
    gust: number | null;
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

interface Reading {
    value: number;
    /** Unix seconds */
    time: number;
}

// A gust older than this compared to the temperature is not worth showing.
const MAX_GUST_LAG_SECONDS = 1800;

function toObservation(
    temperature: Reading | undefined,
    gust: Reading | undefined,
): Observation | undefined {
    if (!temperature) {
        return;
    }

    const isGustRecent =
        gust && gust.time >= temperature.time - MAX_GUST_LAG_SECONDS;
    return {
        temperature: temperature.value,
        gust: isGustRecent ? gust.value : null,
        time: temperature.time,
    };
}

/** Latest value of a parameter in a "timevaluepair" response of FMI. */
function latestFmiReading(xml: string, parameter: string): Reading | undefined {
    const [, series = ""] = xml.split(
        `MeasurementTimeseries gml:id="obs-obs-1-1-${parameter}"`,
    );
    const [points = ""] = series.split("</wml2:MeasurementTimeseries>");
    const matches = points.matchAll(
        /<wml2:time>([^<]+)<\/wml2:time>\s*<wml2:value>([^<]+)<\/wml2:value>/g,
    );
    let latest: Reading | undefined;

    for (const [, time = "", value = ""] of matches) {
        const reading = {
            value: Number(value),
            time: Date.parse(time) / 1000,
        };
        // Missing measurements are "NaN".
        const valid =
            Number.isFinite(reading.value) && Number.isFinite(reading.time);

        if (valid && reading.time > (latest?.time ?? 0)) {
            latest = reading;
        }
    }

    return latest;
}

export function parseFmiObservation(xml: string): Observation | undefined {
    return toObservation(
        latestFmiReading(xml, "t2m"),
        latestFmiReading(xml, "windgust"),
    );
}

const roadStationSchema = z.object({ sensorValues: z.array(z.unknown()) });

const roadSensorSchema = z.object({
    name: z.string(),
    measuredTime: z.iso.datetime(),
    value: z.number(),
});

export function parseRoadObservation(data: unknown): Observation | undefined {
    const readings = new Map<string, Reading>();

    for (const sensor of roadStationSchema.parse(data).sensorValues) {
        // Sensors without a value are left out.
        const result = roadSensorSchema.safeParse(sensor);
        if (result.success) {
            const { name, measuredTime, value } = result.data;
            const time = Math.floor(Date.parse(measuredTime) / 1000);
            readings.set(name, { value, time });
        }
    }

    // Air temperature and maximum wind.
    return toObservation(readings.get("ILMA"), readings.get("MAKSIMITUULI"));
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
    url.searchParams.set("parameters", "t2m,windgust");
    url.searchParams.set("starttime", new Date(start).toISOString());

    const response = await fetchUpstream(url, CACHE_SECONDS);
    return parseFmiObservation(await response.text());
}

async function fetchRoad(id: string) {
    const response = await fetchUpstream(
        `https://tie.digitraffic.fi/api/weather/v1/stations/${id}/data`,
        CACHE_SECONDS,
        { "Digitraffic-User": "weather-relay" },
    );
    return parseRoadObservation(await response.json());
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
