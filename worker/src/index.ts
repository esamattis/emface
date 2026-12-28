import { isAuthorized } from "./auth.ts";
import { type CarStorage, getCar, saveCar } from "./car.ts";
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

export interface Env {
    CAR: CarStorage;
    VERSION: WorkerVersionMetadata;
    /** SHA-256 checksums of the tokens, uploaded with scripts/upload-token-checksums.mts. */
    WATCH_TOKEN_SHA256?: string;
    CAR_TOKEN_SHA256?: string;
}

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
    origin: string,
    location: Location,
    now: Date,
    waitUntil: WaitUntil,
) {
    const stations = nearestStations(
        location,
        await getStations(origin, now, waitUntil),
    );
    return {
        temperature: await getNearestTemperature(stations, now),
        // Tells the watch that this is not a failure.
        noStation: stations.length === 0,
    };
}

/** Everything the watch needs in one request, because each one uses battery. */
async function watchData(
    { origin, searchParams: params }: URL,
    kv: CarStorage,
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
    const [nearest, forecast, prices, car] = await Promise.all([
        location
            ? orNull(getTemperature(origin, location, now, waitUntil))
            : null,
        location ? orNull(getForecast(location, now)) : null,
        params.get("prices") === "1" ? orNull(getPrices(now)) : null,
        orNull(getCar(kv)),
    ]);
    return Response.json({
        temperature: nearest?.temperature ?? null,
        noStation: nearest?.noStation ?? false,
        forecast,
        prices,
        // Left out when not known. Most users have no car here.
        ...(car && { car }),
    });
}

const unauthorized = () =>
    Response.json(
        { error: "Unauthorized" },
        { status: 401, headers: { "www-authenticate": "Bearer" } },
    );

const methodNotAllowed = (allow: string) =>
    Response.json(
        { error: "Method not allowed" },
        { status: 405, headers: { allow } },
    );

async function updateCar(request: Request, kv: CarStorage): Promise<Response> {
    const data: unknown = await request.json().catch(() => null);
    if (!(await saveCar(kv, data, new Date()))) {
        return Response.json(
            {
                error: 'Send {"battery": 72, "locked": true, "measuredAt": "2026-12-28T15:13:00Z"}. measuredAt is optional. It is a datetime with an offset or a Unix timestamp, and not in the future.',
            },
            { status: 400 },
        );
    }
    return new Response(null, { status: 204 });
}

async function handle(
    request: Request,
    env: Env,
    waitUntil: WaitUntil,
): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/car") {
        if (request.method !== "POST") {
            return methodNotAllowed("POST");
        }
        return (await isAuthorized(request, env.CAR_TOKEN_SHA256))
            ? updateCar(request, env.CAR)
            : unauthorized();
    }

    if (request.method !== "GET") {
        return methodNotAllowed("GET");
    }

    if (url.pathname === "/") {
        return frontPage(url.origin);
    }

    if (url.pathname === "/watch") {
        return (await isAuthorized(request, env.WATCH_TOKEN_SHA256))
            ? watchData(url, env.CAR, waitUntil)
            : unauthorized();
    }

    return Response.json({ error: "Not found" }, { status: 404 });
}

async function handleSafely(
    request: Request,
    env: Env,
    waitUntil: WaitUntil,
): Promise<Response> {
    try {
        return await handle(request, env, waitUntil);
    } catch (error) {
        console.error("Request failed", error);
        return Response.json({ error: "Upstream failed" }, { status: 502 });
    }
}

export default {
    async fetch(request, env, context: Pick<ExecutionContext, "waitUntil">) {
        const response = await handleSafely(request, env, (promise) =>
            context.waitUntil(promise),
        );
        // A header, so that the watch does not have to store it.
        const { id, timestamp } = env.VERSION;
        response.headers.set("x-emface-version", `${id} ${timestamp}`);
        return response;
    },
} satisfies ExportedHandler<Env>;
