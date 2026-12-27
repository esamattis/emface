import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
    parseFmiObservation,
    parseRoadObservation,
} from "../src/temperatures.ts";

const fixture = (name: string) =>
    readFileSync(`${import.meta.dirname}/fixtures/${name}`, "utf8");

const fmiSeries = (parameter: string, points: [string, string][]) =>
    `<wml2:MeasurementTimeseries gml:id="obs-obs-1-1-${parameter}">` +
    points
        .map(
            ([time, value]) =>
                `<wml2:time>2026-12-27T${time}:00Z</wml2:time><wml2:value>${value}</wml2:value>`,
        )
        .join("") +
    "</wml2:MeasurementTimeseries>";

test("reads the latest FMI observation", () => {
    assert.deepEqual(parseFmiObservation(fixture("fmi.xml")), {
        temperature: 3.6,
        gust: 11.1,
        time: Date.parse("2026-12-27T11:20:00Z") / 1000,
    });
});

test("skips missing FMI values", () => {
    const temperature = fmiSeries("t2m", [
        ["10:00", "-3.5"],
        ["10:10", "NaN"],
    ]);
    const oldGust = fmiSeries("windgust", [
        ["09:20", "9"],
        ["10:00", "NaN"],
    ]);

    assert.equal(parseFmiObservation(temperature)?.temperature, -3.5);
    assert.equal(parseFmiObservation(temperature)?.gust, null);
    assert.equal(parseFmiObservation(temperature + oldGust)?.gust, null);
    assert.equal(parseFmiObservation(oldGust), undefined);
    assert.equal(parseFmiObservation("<empty/>"), undefined);
});

test("reads the observation of a road station", () => {
    const data = JSON.parse(fixture("road.json"));
    assert.deepEqual(parseRoadObservation(data), {
        temperature: 3.3,
        gust: 8,
        time: Date.parse("2026-12-27T10:09:54Z") / 1000,
    });

    const withoutWind = {
        sensorValues: data.sensorValues.filter(
            (sensor: { name: string }) => sensor.name !== "MAKSIMITUULI",
        ),
    };
    assert.equal(parseRoadObservation(withoutWind)?.gust, null);
    assert.equal(parseRoadObservation({ sensorValues: [] }), undefined);
});
