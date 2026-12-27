import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
    parseFmiTemperature,
    parseRoadTemperature,
    parseStations,
} from "../src/temperatures.ts";

const fixture = (name: string) =>
    readFileSync(`${import.meta.dirname}/fixtures/${name}`, "utf8");

test("reads the latest FMI temperature", () => {
    assert.deepEqual(parseFmiTemperature(fixture("fmi.xml")), {
        temperature: 4.1,
        time: Date.parse("2026-12-27T10:10:00Z") / 1000,
    });
});

test("skips missing FMI values", () => {
    const point = (time: string, value: string) =>
        `<wml2:time>${time}</wml2:time><wml2:value>${value}</wml2:value>`;
    const xml =
        point("2026-12-27T10:00:00Z", "-3.5") +
        point("2026-12-27T10:10:00Z", "NaN");

    assert.equal(parseFmiTemperature(xml)?.temperature, -3.5);
    assert.equal(parseFmiTemperature("<empty/>"), undefined);
});

test("reads the air temperature of a road station", () => {
    assert.deepEqual(parseRoadTemperature(JSON.parse(fixture("road.json"))), {
        temperature: 3.3,
        time: Date.parse("2026-12-27T10:09:54Z") / 1000,
    });
    assert.equal(parseRoadTemperature({ sensorValues: [] }), undefined);
});

test("validates stations", () => {
    assert.deepEqual(parseStations("fmi:101191,road:5004"), [
        { source: "fmi", id: "101191" },
        { source: "road", id: "5004" },
    ]);

    const invalid = [null, "", "fmi:", "fmi:1,", "x:1", "road:1/../2"];
    for (const value of [...invalid, Array(6).fill("fmi:1").join()]) {
        assert.equal(parseStations(value), undefined);
    }
});
