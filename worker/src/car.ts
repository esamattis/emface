import { z } from "zod/mini";
import { parseTimestamp } from "./timestamp.ts";

/** The parts of KVNamespace that are used here. */
export interface CarStorage {
    get(key: string, type: "json"): Promise<unknown>;
    put(
        key: string,
        value: string,
        options: { expirationTtl: number },
    ): Promise<void>;
}

const KEY = "car";
/** The watch hides the car after the same time, see MAX_AGE in source/CarStore.mc. */
export const EXPIRATION_SECONDS = 2 * 3600;
/** The clock of the sender may be a little ahead. */
const MAX_AHEAD_MS = 5 * 60 * 1000;
/** An earlier time is a mistake, such as 0 for a time that is not known. */
const MIN_MEASURED_MS = Date.UTC(2000, 0);

const updateSchema = z.object({
    /** Percent. */
    battery: z.number().check(z.minimum(0), z.maximum(100)),
    locked: z.boolean(),
    /** When the car was measured. The time of arrival if missing. See parseTimestamp for the formats. */
    measuredAt: z.optional(z.union([z.string(), z.number()])),
});

const carSchema = z.object({
    battery: z.number(),
    locked: z.boolean(),
    /** When the update arrived, in Unix seconds. */
    time: z.number(),
    /** When the car was measured, in Unix seconds. Never after `time`. Old entries do not have it. */
    measuredAt: z.optional(z.number()),
});

export type Car = z.infer<typeof carSchema>;

/** Returns false if the data is not valid. */
export async function saveCar(
    kv: CarStorage,
    data: unknown,
    now: Date,
): Promise<boolean> {
    const update = updateSchema.safeParse(data);
    if (!update.success) {
        return false;
    }
    const arrived = now.getTime();
    const measured = parseTimestamp(update.data.measuredAt ?? arrived);
    // Written so that NaN is not valid either.
    if (!(measured >= MIN_MEASURED_MS && measured <= arrived + MAX_AHEAD_MS)) {
        return false;
    }
    const car: Car = {
        battery: Math.round(update.data.battery),
        locked: update.data.locked,
        time: Math.floor(arrived / 1000),
        measuredAt: Math.floor(Math.min(measured, arrived) / 1000),
    };
    await kv.put(KEY, JSON.stringify(car), {
        expirationTtl: EXPIRATION_SECONDS,
    });
    return true;
}

/** Null if there has been no update in two hours. */
export async function getCar(kv: CarStorage): Promise<Car | null> {
    const data = await kv.get(KEY, "json");
    return data === null ? null : carSchema.parse(data);
}
