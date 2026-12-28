#!/usr/bin/env node
// Updates the screenshots on the front page of the Worker from the --demo build.
import { $, fs } from "zx";
import { readWindow, ROOT } from "./lib.mts";

process.chdir(ROOT);
const { screenX, screenY } = await readWindow("vivoactive5");
const run = $({ stdio: "inherit" });
await run`scripts/build.mts --demo`;

// Choose a time zone where it is now 13, so that the arrow of the current 15 minutes is always in
// the same area. The sign is reversed in Etc/GMT names.
const hours = new Date().getUTCHours() - 13;
const env = {
    ...process.env,
    TZ: `Etc/GMT${hours < 0 ? "" : "+"}${hours}`,
};
await fs.mkdirp("worker/public");

async function save(name: string, options: Record<string, string>) {
    await run({ env: { ...env, ...options } })`scripts/simulate.mts --demo`;
    // The 390x390 screen, without the picture of the watch around it.
    const crop = `390x390+${screenX}+${screenY}`;
    await $`convert bin/simulator-demo.png -crop ${crop} +repage -strip worker/public/${name}.png`;
}
await save("forecast", { SIM_HOLD: "290" });
await save("face", {});

const face = await fs.readFile("worker/src/face.ts", "utf8");
await fs.writeFile(
    "worker/src/face.ts",
    face.replace(
        /SCREENSHOT_MINUTE = \d+/,
        `SCREENSHOT_MINUTE = ${new Date().getMinutes()}`,
    ),
);
console.log("Saved worker/public/face.png and forecast.png");
