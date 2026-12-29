import { parseFmiPlace, parseFmiSeries } from "./fmi.ts";
import type { Location } from "./nearest.ts";
import { fetchUpstream } from "./upstream.ts";

const TIME_ZONE = "Europe/Helsinki";

// The icon and the temperatures are for the hours when people are awake. Rain or frost at 3 in the
// morning does not matter.
const FIRST_HOUR = 7;
const LAST_HOUR = 21;

/**
 * Names of the icons on the watch. Sleet means both rain and snow. Old versions of the face draw
 * any other name as sleet, so new icons go to Symbol.
 */
export type Weather = "sun" | "cloud" | "rain" | "snow" | "sleet";

/** Icons that tell more than Weather. The watch uses Weather if it does not know the name. */
export type Symbol = "overcast" | "thunder" | "freezing-rain";

export interface ForecastDay {
    /** Local date, such as 2026-12-27. */
    date: string;
    weather: Weather;
    /** Left out when there is nothing to add to weather. */
    symbol?: Symbol;
    min: number;
    max: number;
    /** Place near the rounded location. The same for every day. */
    place?: string;
}

// SmartSymbol codes of FMI. At night they are 100 larger, which is removed before using these.
// https://github.com/fmidev/opendata-resources/tree/master/symbols/SmartSymbol
const MOSTLY_CLEAR = 2;
// Overcast, and fog, which hides the sun as well.
const GRAY = [7, 9];
// Drizzle and rain.
const FREEZING_RAIN = [14, 17];

const isSleet = (code: number) => code >= 41 && code <= 49;
const isSnow = (code: number) => code >= 51 && code <= 59;
const isThunder = (code: number) => code >= 71 && code <= 77;
/** Everything else that falls: drizzle, showers, rain, hail and thunder. */
const isRain = (code: number) => code >= 11 && !isSleet(code) && !isSnow(code);

/**
 * Picks the icon for SmartSymbol codes, one for every hour. An hour of freezing rain or thunder is
 * enough, because they are warnings. Freezing rain comes first: the ice stays after the rain.
 */
export function summarize(smartSymbols: number[]): {
    weather: Weather;
    symbol?: Symbol;
} {
    const codes = smartSymbols.map((code) => code % 100);
    const weather = summarizeWeather(codes);
    if (codes.some((code) => FREEZING_RAIN.includes(code))) {
        return { weather, symbol: "freezing-rain" };
    }
    if (codes.some(isThunder)) {
        return { weather, symbol: "thunder" };
    }
    // A dry day is overcast when over half of it is gray. Otherwise the sun is seen at times.
    const gray = codes.filter((code) => GRAY.includes(code)).length;
    if (weather === "cloud" && gray > codes.length / 2) {
        return { weather, symbol: "overcast" };
    }
    return { weather };
}

function summarizeWeather(codes: number[]): Weather {
    const hasSnow = codes.some(isSnow);
    const hasRain = codes.some(isRain);

    if (codes.some(isSleet) || (hasSnow && hasRain)) {
        return "sleet";
    }
    if (hasSnow) {
        return "snow";
    }
    if (hasRain) {
        return "rain";
    }
    const clear = codes.filter((code) => code <= MOSTLY_CLEAR).length;
    return clear > codes.length / 2 ? "sun" : "cloud";
}

// This locale has the format 2026-12-27 13:00.
const localFormat = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TIME_ZONE,
    dateStyle: "short",
    timeStyle: "short",
});

/** Date and hour in Finland, such as "2026-12-27 13". */
const localHour = (time: Date) => localFormat.format(time).slice(0, 13);

/** Today and tomorrow in Finland. */
function forecastDates(now: Date): [string, string] {
    const today = localHour(now).slice(0, 10);
    const tomorrow = new Date(`${today}T00:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return [today, tomorrow.toISOString().slice(0, 10)];
}

/**
 * Today and tomorrow. Today is for the hours that are left, or for the whole day from FIRST_HOUR to
 * LAST_HOUR if none are.
 */
export function compactForecast(xml: string, now: Date): ForecastDay[] {
    const place = parseFmiPlace(xml);
    const symbols = new Map(
        parseFmiSeries(xml, "SmartSymbol").map(({ time, value }) => [
            time,
            value,
        ]),
    );
    const hours = parseFmiSeries(xml, "Temperature").flatMap(
        ({ time, value: temperature }) => {
            const code = symbols.get(time);
            const local = localHour(new Date(time * 1000));
            const hour = Number(local.slice(11));
            return code !== undefined && hour >= FIRST_HOUR && hour <= LAST_HOUR
                ? [{ local, code, temperature }]
                : [];
        },
    );

    const days = forecastDates(now).flatMap((date) => {
        const day = hours.filter(({ local }) => local.startsWith(date));
        const left = day.filter(({ local }) => local >= localHour(now));
        const used = left.length > 0 ? left : day;
        if (used.length === 0) {
            return [];
        }
        const temperatures = used.map(({ temperature }) => temperature);
        return [
            {
                date,
                ...summarize(used.map(({ code }) => code)),
                min: Math.min(...temperatures),
                max: Math.max(...temperatures),
                ...(place && { place }),
            },
        ];
    });
    if (days.length === 0) {
        throw new Error("No forecast in the response of FMI");
    }
    return days;
}

export async function getForecast(
    { lat, lon }: Location,
    now: Date,
): Promise<ForecastDay[]> {
    const [today, tomorrow] = forecastDates(now);
    const url = new URL("https://opendata.fmi.fi/wfs?request=getFeature");
    url.searchParams.set(
        "storedquery_id",
        "fmi::forecast::edited::weather::scandinavia::point::timevaluepair",
    );
    // Within about 600 m, without telling FMI more than it needs. It also makes the cache more useful.
    // One decimal is too few: it can move a place on the coast to an island, which has other weather.
    url.searchParams.set("latlon", `${lat.toFixed(2)},${lon.toFixed(2)}`);
    url.searchParams.set("parameters", "Temperature,SmartSymbol");
    url.searchParams.set("timestep", "60");
    // FIRST_HOUR in summer and LAST_HOUR in winter. Without these, the hours that have passed are
    // left out.
    url.searchParams.set("starttime", `${today}T04:00:00Z`);
    url.searchParams.set("endtime", `${tomorrow}T19:00:00Z`);

    const response = await fetchUpstream(url, 3600);
    return compactForecast(await response.text(), now);
}
