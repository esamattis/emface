import { z } from "zod/mini";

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

const updateSchema = z.object({
    /** Percent. */
    battery: z.number().check(z.minimum(0), z.maximum(100)),
    locked: z.boolean(),
});

const carSchema = z.object({
    battery: z.number(),
    locked: z.boolean(),
    /** When the update arrived, in Unix seconds. */
    time: z.number(),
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
    const car: Car = {
        battery: Math.round(update.data.battery),
        locked: update.data.locked,
        time: Math.floor(now.getTime() / 1000),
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
