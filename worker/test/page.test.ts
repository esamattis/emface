import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { frontPage } from "../src/page.ts";

test("serves the front page as HTML", async () => {
    const response = frontPage();
    const html = await response.text();

    assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
    assert.ok(existsSync(`${import.meta.dirname}/../public/face.png`));
    assert.match(html, /href="\/face\.png"/);
    // Every number on the face has an explanation.
    const [, list = ""] = /<ol>(.*?)<\/ol>/s.exec(html) ?? [];
    assert.equal(
        html.match(/class="number"/g)?.length,
        list.match(/<li>/g)?.length,
    );
    assert.doesNotMatch(html, /undefined|NaN/);
});
