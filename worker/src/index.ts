import { getForecast } from "./forecast.ts";
import {
    getNearestTemperature,
    type Location,
    nearestStations,
    parseLocation,
} from "./nearest.ts";
import { frontPage } from "./page.ts";
import { getPrices } from "./prices.ts";
import { getStations } from "./stations.ts";

type WaitUntil = (promise: Promise<unknown>) => void;

/** Logs the error and returns null, so that the other data still gets through. */
async function orNull<T>(promise: Promise<T>): Promise<T | null> {
    try {
        return await promise;
    } catch (error) {
        console.error("Upstream failed", error);
        return null;
    }
}

async function getTemperature(
    location: Location,
    now: Date,
    waitUntil: WaitUntil,
) {
    const stations = nearestStations(
        location,
        await getStations(now, waitUntil),
    );
    return {
        temperature: await getNearestTemperature(stations, now),
        // Tells the watch that this is not a failure.
        noStation: stations.length === 0,
    };
}

/** Everything the watch needs in one request, because each one uses battery. */
async function watchData(
    params: URLSearchParams,
    waitUntil: WaitUntil,
): Promise<Response> {
    const locationParam = params.get("location");
    const location = parseLocation(locationParam ?? "");
    if (locationParam !== null && !location) {
        return Response.json(
            { error: "Use ?location=60.90,26.92&prices=1" },
            { status: 400 },
        );
    }

    const now = new Date();
    const [nearest, forecast, prices] = await Promise.all([
        location ? orNull(getTemperature(location, now, waitUntil)) : null,
        location ? orNull(getForecast(location, now)) : null,
        params.get("prices") === "1" ? orNull(getPrices(now)) : null,
    ]);
    return Response.json({
        temperature: nearest?.temperature ?? null,
        noStation: nearest?.noStation ?? false,
        forecast,
        prices,
    });
}

async function handle(
    request: Request,
    waitUntil: WaitUntil,
): Promise<Response> {
    const url = new URL(request.url);

    if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
    }

    if (url.pathname === "/") {
        return frontPage();
    }

    if (url.pathname === "/watch") {
        return watchData(url.searchParams, waitUntil);
    }

    return Response.json({ error: "Not found" }, { status: 404 });
}

export default {
    async fetch(request, _env, context: Pick<ExecutionContext, "waitUntil">) {
        try {
            return await handle(request, (promise) =>
                context.waitUntil(promise),
            );
        } catch (error) {
            console.error("Request failed", error);
            return Response.json({ error: "Upstream failed" }, { status: 502 });
        }
    },
} satisfies ExportedHandler;
