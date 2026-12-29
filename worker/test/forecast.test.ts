import assert from "node:assert/strict";
import { test } from "node:test";
import { compactForecast, summarize } from "../src/forecast.ts";

const dates = ["2026-12-27", "2026-12-28"];

/** Overcast and 0 degrees, except for the given SmartSymbols and temperatures by hour in winter time. */
function response(
    codes: Record<string, number> = {},
    temperatures: Record<string, number | null> = {},
) {
    const hours = dates.flatMap((date) =>
        Array.from(
            { length: 24 },
            (_, hour) => `${date}T${String(hour).padStart(2, "0")}`,
        ),
    );
    const series = (parameter: string, value: (hour: string) => number) => {
        const points = hours.map((hour) => {
            const time = new Date(`${hour}:00:00+02:00`).toISOString();
            return `<wml2:time>${time}</wml2:time> <wml2:value>${value(hour)}</wml2:value>`;
        });
        return `<wml2:MeasurementTimeseries gml:id="mts-1-1-${parameter}">${points.join("")}</wml2:MeasurementTimeseries>`;
    };
    return (
        series("Temperature", (hour) => {
            const temperature = temperatures[hour];
            return temperature === null ? NaN : (temperature ?? 0);
        }) + series("SmartSymbol", (hour) => codes[hour] ?? 7)
    );
}

const weather = (codes: Record<string, number>, now: string) =>
    compactForecast(response(codes), new Date(now)).map((day) => day.weather);

const symbol = (codes: number[]) => summarize(codes).symbol;

test("summarizes the weather codes", () => {
    const summary = (codes: number[]) => summarize(codes).weather;
    assert.equal(summary([1, 2, 2, 7]), "sun");
    assert.equal(summary([1, 4, 7, 9]), "cloud");
    // Drizzle, showers, rain and hail.
    for (const code of [11, 21, 27, 31, 39, 61, 67]) {
        assert.equal(summary([1, 1, 1, code]), "rain");
    }
    for (const code of [51, 56, 59]) {
        assert.equal(summary([1, 1, code]), "snow");
    }
    for (const code of [41, 46, 49]) {
        assert.equal(summary([1, 1, code]), "sleet");
    }
    assert.equal(summary([37, 57]), "sleet");
});

test("understands the codes of the night", () => {
    assert.deepEqual(summarize([101, 102]), { weather: "sun" });
    assert.deepEqual(summarize([107, 109]), summarize([7, 9]));
    assert.deepEqual(summarize([104, 151]), { weather: "snow" });
    assert.deepEqual(summarize([117]), summarize([17]));
});

test("has a symbol for days that are mostly overcast or foggy", () => {
    assert.deepEqual(summarize([7, 7, 7]), {
        weather: "cloud",
        symbol: "overcast",
    });
    assert.equal(symbol([1, 7, 7]), "overcast");
    assert.equal(symbol([4, 7, 9, 9]), "overcast");
    // Half is not enough.
    assert.deepEqual(summarize([1, 4, 7, 9]), { weather: "cloud" });
    assert.deepEqual(summarize([6, 6, 6]), { weather: "cloud" });
    assert.deepEqual(summarize([1, 1, 7]), { weather: "sun" });
});

test("has no overcast symbol when it rains or snows", () => {
    assert.deepEqual(summarize([7, 7, 11]), { weather: "rain" });
    assert.deepEqual(summarize([7, 7, 57]), { weather: "snow" });
    assert.deepEqual(summarize([7, 7, 47]), { weather: "sleet" });
});

test("has a symbol for thunder and freezing rain", () => {
    for (const code of [71, 74, 77]) {
        assert.deepEqual(summarize([1, 1, code]), {
            weather: "rain",
            symbol: "thunder",
        });
    }
    for (const code of [14, 17]) {
        assert.deepEqual(summarize([1, 1, code]), {
            weather: "rain",
            symbol: "freezing-rain",
        });
    }
});

test("prefers freezing rain, then thunder, over the other weather", () => {
    assert.equal(symbol([7, 37, 57, 77]), "thunder");
    assert.equal(symbol([7, 37, 57, 17]), "freezing-rain");
    assert.equal(symbol([77, 14]), "freezing-rain");
    // Faces that do not know the symbol still show rain and snow.
    assert.equal(summarize([57, 17]).weather, "sleet");
});

test("returns today and tomorrow", () => {
    assert.deepEqual(
        compactForecast(
            response(
                { "2026-12-28T12": 37 },
                {
                    "2026-12-27T14": -15.2,
                    "2026-12-28T07": -1.9,
                    "2026-12-28T21": 3.7,
                },
            ),
            new Date("2026-12-27T11:25:00Z"),
        ),
        [
            {
                date: "2026-12-27",
                weather: "cloud",
                symbol: "overcast",
                min: -15.2,
                max: 0,
            },
            { date: "2026-12-28", weather: "rain", min: -1.9, max: 3.7 },
        ],
    );
});

test("ignores the night and the hours that have passed", () => {
    const codes = {
        "2026-12-27T03": 37,
        "2026-12-27T13": 57,
        "2026-12-28T23": 37,
    };
    // 13:25 and 14:00 in local time.
    assert.deepEqual(weather(codes, "2026-12-27T11:25:00Z"), ["snow", "cloud"]);
    assert.deepEqual(weather(codes, "2026-12-27T12:00:00Z"), [
        "cloud",
        "cloud",
    ]);
});

test("takes the temperatures from the same hours as the icon", () => {
    const temperatures = {
        // Night, and a morning that has passed.
        "2026-12-27T03": -20,
        "2026-12-27T07": -9,
        "2026-12-27T12": 9,
        "2026-12-27T13": 4,
        "2026-12-27T21": -3,
        "2026-12-27T22": -21,
        "2026-12-28T06": -22,
        "2026-12-28T07": -5,
        "2026-12-28T21": 6,
        "2026-12-28T22": 22,
    };
    const range = (now: string) =>
        compactForecast(response({}, temperatures), new Date(now)).map(
            ({ min, max }) => [min, max],
        );
    const tomorrow = [-5, 6];
    // 05:00, 13:25, 21:59 and 22:00 in local time. Nothing is left at 22:00, so the whole day is used.
    assert.deepEqual(range("2026-12-27T03:00:00Z"), [[-9, 9], tomorrow]);
    assert.deepEqual(range("2026-12-27T11:25:00Z"), [[-3, 4], tomorrow]);
    assert.deepEqual(range("2026-12-27T19:59:00Z"), [[-3, -3], tomorrow]);
    assert.deepEqual(range("2026-12-27T20:00:00Z"), [[-9, 9], tomorrow]);
});

test("skips hours without a temperature, and days without any", () => {
    const missing = Object.fromEntries(
        Array.from({ length: 24 }, (_, hour) => [
            `2026-12-28T${String(hour).padStart(2, "0")}`,
            null,
        ]),
    );
    assert.deepEqual(
        compactForecast(
            response({}, { ...missing, "2026-12-27T15": null }),
            new Date("2026-12-27T11:25:00Z"),
        ),
        [
            {
                date: "2026-12-27",
                weather: "cloud",
                symbol: "overcast",
                min: 0,
                max: 0,
            },
        ],
    );
});

test("changes the day at midnight in Finland", () => {
    const days = (now: string) =>
        compactForecast(response(), new Date(now)).map(({ date }) => date);
    // 23:50 on the 27th and 00:10 on the 28th.
    assert.deepEqual(days("2026-12-27T21:50:00Z"), dates);
    assert.deepEqual(days("2026-12-27T22:10:00Z"), ["2026-12-28"]);
});

test("follows summer time", () => {
    const point = (time: string, value: number) =>
        `<wml2:time>${time}</wml2:time><wml2:value>${value}</wml2:value>`;
    const series = (parameter: string, values: number[]) =>
        `<wml2:MeasurementTimeseries gml:id="mts-1-1-${parameter}">${[
            // 06:00, 07:00, 21:00 and 22:00 in local time.
            "2026-07-01T03:00:00Z",
            "2026-07-01T04:00:00Z",
            "2026-07-01T18:00:00Z",
            "2026-07-01T19:00:00Z",
        ]
            .map((time, index) => point(time, values[index] ?? NaN))
            .join("")}</wml2:MeasurementTimeseries>`;
    const xml =
        series("Temperature", [1, 10, 20, 30]) +
        series("SmartSymbol", [37, 1, 1, 37]);
    assert.deepEqual(compactForecast(xml, new Date("2026-07-01T00:00:00Z")), [
        { date: "2026-07-01", weather: "sun", min: 10, max: 20 },
    ]);
});

test("tells the municipality, or the place if it is not known", () => {
    const place = (name: string, region?: string) =>
        compactForecast(
            `<gml:name codeSpace="http://xml.fmi.fi/namespace/locationcode/name">${name}</gml:name>
            <target:country codeSpace="http://xml.fmi.fi/namespace/location/country">Finland</target:country>
            ${region ? `<target:region codeSpace="http://xml.fmi.fi/namespace/location/region">${region}</target:region>` : ""}
            ${response()}`,
            new Date("2026-12-27T11:25:00Z"),
        ).map((day) => day.place);
    assert.deepEqual(place("Tilkka", "Helsinki"), ["Helsinki", "Helsinki"]);
    assert.deepEqual(place("Enontekiö", "Finland"), ["Enontekiö", "Enontekiö"]);
    assert.deepEqual(place("Föglö Udd"), ["Föglö Udd", "Föglö Udd"]);
    assert.deepEqual(place("X", "A &amp; B&apos;s"), ["A & B's", "A & B's"]);
});

test("rejects an unexpected response", () => {
    assert.throws(() => compactForecast("<error/>", new Date()));
});
