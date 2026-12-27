import { getPrices } from "./prices.ts";
import { getTemperatures, parseStations } from "./temperatures.ts";

async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
    }

    if (url.pathname === "/prices") {
        return Response.json(await getPrices(new Date()));
    }

    if (url.pathname === "/temperatures") {
        const stations = parseStations(url.searchParams.get("stations"));
        if (!stations) {
            return Response.json(
                { error: "Use ?stations=fmi:101191,road:5004 (at most 5)" },
                { status: 400 },
            );
        }

        const temperatures = await getTemperatures(stations, new Date());
        return Response.json({ temperatures });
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
