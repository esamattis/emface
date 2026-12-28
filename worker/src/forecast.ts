import { z } from "zod/mini";
import type { Location } from "./nearest.ts";
import { fetchUpstream } from "./upstream.ts";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// The icon tells about the hours when people are awake. Rain at 3 in the morning does not matter.
const FIRST_HOUR = 7;
const LAST_HOUR = 21;

const forecastSchema = z.object({
    utc_offset_seconds: z.number(),
    hourly: z.object({
        time: z.array(z.string()),
        weather_code: z.array(z.nullable(z.number())),
    }),
    daily: z.object({
        time: z.array(z.string()),
        temperature_2m_min: z.array(z.nullable(z.number())),
        temperature_2m_max: z.array(z.nullable(z.number())),
    }),
});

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
}

const FREEZING_RAIN = [56, 57, 66, 67];
// Overcast, and the two kinds of fog, which hides the sun as well.
const GRAY = [3, 45, 48];

/**
 * Picks the icon for WMO weather codes, one for every hour. An hour of freezing rain or thunder is
 * enough, because they are warnings. Freezing rain comes first: the ice stays after the rain.
 */
export function summarize(codes: number[]): {
    weather: Weather;
    symbol?: Symbol;
} {
    const weather = summarizeWeather(codes);
    if (codes.some((code) => FREEZING_RAIN.includes(code))) {
        return { weather, symbol: "freezing-rain" };
    }
    if (codes.some((code) => code >= 95)) {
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
    const hasSnow = codes.some(
        (code) => (code >= 71 && code <= 77) || code === 85 || code === 86,
    );
    const hasRain = codes.some(
        (code) =>
            (code >= 51 && code <= 67) ||
            (code >= 80 && code <= 82) ||
            code >= 95,
    );

    if (hasSnow && hasRain) {
        return "sleet";
    }
    if (hasSnow) {
        return "snow";
    }
    if (hasRain) {
        return "rain";
    }
    // 0 is a clear sky and 1 is mainly clear.
    const clear = codes.filter((code) => code <= 1).length;
    return clear > codes.length / 2 ? "sun" : "cloud";
}

/** Today and tomorrow. The icon of today is for the hours that are left. */
export function compactForecast(data: unknown, now: Date): ForecastDay[] {
    const { utc_offset_seconds, hourly, daily } = forecastSchema.parse(data);
    // The times in the response are local, without an offset: 2026-12-27T13:00.
    const localHour = new Date(now.getTime() + utc_offset_seconds * 1000)
        .toISOString()
        .slice(0, 13);
    const today = localHour.slice(0, 10);

    return daily.time.flatMap((date, index) => {
        const min = daily.temperature_2m_min[index];
        const max = daily.temperature_2m_max[index];
        const hours = hourly.time.flatMap((time, hourIndex) => {
            const code = hourly.weather_code[hourIndex];
            const hour = Number(time.slice(11, 13));
            return typeof code === "number" &&
                time.startsWith(date) &&
                hour >= FIRST_HOUR &&
                hour <= LAST_HOUR
                ? [{ time, code }]
                : [];
        });

        // The cached response may be from yesterday.
        if (
            date < today ||
            typeof min !== "number" ||
            typeof max !== "number" ||
            hours.length === 0
        ) {
            return [];
        }

        const left = hours.filter(({ time }) => time.slice(0, 13) >= localHour);
        const codes = (left.length > 0 ? left : hours).map(({ code }) => code);
        return [{ date, ...summarize(codes), min, max }];
    });
}

export async function getForecast(
    location: Location,
    now: Date,
): Promise<ForecastDay[]> {
    const url = new URL(FORECAST_URL);
    url.search = new URLSearchParams({
        // About 10 km: enough for a forecast, without telling Open-Meteo more than it needs. It
        // also makes the cache more useful.
        latitude: location.lat.toFixed(1),
        longitude: location.lon.toFixed(1),
        hourly: "weather_code",
        daily: "temperature_2m_min,temperature_2m_max",
        timezone: "auto",
        forecast_days: "2",
    }).toString();
    // The free API limits requests by IP address, and Workers share theirs.
    const response = await fetchUpstream(url, 3600);
    return compactForecast(await response.json(), now);
}
