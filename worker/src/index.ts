import { getForecast } from "./forecast.ts";
import { getNearestTemperature, parseLocation } from "./nearest.ts";
import { frontPage } from "./page.ts";
import { getPrices } from "./prices.ts";

/** Logs the error and returns null, so that the other data still gets through. */
async function orNull<T>(promise: Promise<T>): Promise<T | null> {
    try {
        return await promise;
    } catch (error) {
        console.error("Upstream failed", error);
        return null;
    }
}

/** Everything the watch needs in one request, because each one uses battery. */
async function watchData(params: URLSearchParams): Promise<Response> {
    const locationParam = params.get("location");
    const location = parseLocation(locationParam ?? "");
    if (locationParam !== null && !location) {
        return Response.json(
            { error: "Use ?location=60.90,26.92&prices=1" },
            { status: 400 },
        );
    }

    const now = new Date();
    const [temperature, forecast, prices] = await Promise.all([
        location ? orNull(getNearestTemperature(location, now)) : null,
        location ? orNull(getForecast(location, now)) : null,
        params.get("prices") === "1" ? orNull(getPrices(now)) : null,
    ]);
    return Response.json({ temperature, forecast, prices });
}

async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
    }

    if (url.pathname === "/") {
        return frontPage();
    }

    if (url.pathname === "/watch") {
        return watchData(url.searchParams);
    }

    return Response.json({ error: "Not found" }, { status: 404 });
}

export default {
    async fetch(request) {
        try {
            return await handle(request);
        } catch (error) {
            console.error("Request failed", error);
            return Response.json({ error: "Upstream failed" }, { status: 502 });
        }
    },
} satisfies ExportedHandler;
