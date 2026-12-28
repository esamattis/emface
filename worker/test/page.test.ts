import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { frontPage } from "../src/page.ts";

test("serves the front page as HTML", async () => {
    const response = frontPage();
    const html = await response.text();

    assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
    assert.ok(existsSync(`${import.meta.dirname}/../public/face.png`));
    assert.match(html, /href="\/face\.png"/);
    // Every number on the face has an explanation.
    const [, list = ""] = /<ol class="parts">(.*?)<\/ol>/s.exec(html) ?? [];
    assert.equal(
        html.match(/class="number"/g)?.length,
        list.match(/<li>/g)?.length,
    );
    assert.doesNotMatch(html, /undefined|NaN/);
});

const source = (name: string) =>
    readFileSync(`${import.meta.dirname}/../../source/${name}`, "utf8");

const html = await frontPage().text();

function assertColor(color: string | undefined, label: string) {
    assert.ok(color, `No color for ${label}`);
    assert.ok(
        html.includes(`style="background:#${color}"></span>${label}<`),
        `${label} should be #${color}`,
    );
}

test("explains the same price colors as the watch uses", () => {
    const ring = source("PriceRing.mc");
    const limits = [...ring.matchAll(/price < (\d+)/g)].map(
        ([, limit]) => limit,
    );
    const colors = [...ring.matchAll(/return 0x(\w{6});/g)].map(
        ([, hex]) => hex,
    );
    const labels = limits.map((limit, index) =>
        index === 0 ? `under ${limit}` : `${limits[index - 1]}–${limit}`,
    );
    labels.push(`${limits.at(-1)} or more`);

    assert.equal(colors.length, 5);
    assert.equal(labels.length, colors.length);
    for (const [index, label] of labels.entries()) {
        assertColor(colors[index], label);
    }

    assertColor(/NO_PRICE = 0x(\w{6})/.exec(ring)?.[1], "not known");
    // The example of a past price is the third color, dimmed like in the watch.
    const dimmed = (colors[2]?.match(/../g) ?? [])
        .map((part) => Math.floor(Number.parseInt(part, 16) / 3))
        .map((part) => part.toString(16).padStart(2, "0").toUpperCase());
    assertColor(dimmed.join(""), "dimmed: past price");
});

test("explains the same status colors as the watch uses", () => {
    const status = source("FetchStatus.mc");
    const color = (name: string) =>
        new RegExp(`${name}:\\s*return 0x(\\w{6});`).exec(status)?.[1];

    assertColor(color("case CURRENT"), "Green");
    assertColor(color("case STALE"), "Yellow");
    assertColor(color("case MISSING"), "Red");
    assertColor(color("default"), "Gray");
});

test("shows the forecast symbols in the same colors as the watch", () => {
    const [, list = ""] = /<ul class="symbols">(.*?)<\/ul>/s.exec(html) ?? [];
    assert.equal(list.match(/<svg/g)?.length, 8);
    const [, drawing = ""] =
        /function drawWeather\((.*?)function drawRoad/s.exec(
            source("Icons.mc"),
        ) ?? [];
    const colors = [...drawing.matchAll(/0x(\w{6})/g)].map(([, hex]) => hex);
    assert.ok(colors.length > 0);
    for (const color of colors) {
        assert.ok(list.includes(`#${color}`), `No symbol uses #${color}`);
    }
});
