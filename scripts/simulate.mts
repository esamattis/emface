#!/usr/bin/env node
// Runs a build from scripts/build.mts in the simulator on a virtual display.
//   (none)  runs bin/emface-simulator.prg, which is in Helsinki, saves bin/simulator.png
//   --abroad  runs the watch build bin/emface.prg, which is in Kansas in the simulator, saves
//           bin/simulator-abroad.png
//   --demo  runs bin/emface-demo.prg, saves bin/simulator-demo.png
//   --test  runs the unit tests in bin/emface-test.prg, fails if any of them fails
//   --device <id>  runs the build of another watch, together with any of the above. The id is added
//           to the names, such as bin/simulator-fr165.png and bin/simulator-fr165-demo.png.
// SIM_WAIT=10 waits that many seconds before the screenshot, instead of 3.
// SIM_HOLD=290 holds a finger at that height of the 390x390 screen before the screenshot.
// Only one can run at a time, because the simulator uses a fixed port.
import { $, fs, path, type ProcessPromise, sleep } from "zx";
import {
    fail,
    parseOptions,
    readWindow,
    ROOT,
    sdkBin,
    waitFor,
} from "./lib.mts";

const { mode, device, suffix } = parseOptions(["demo", "test", "abroad"]);
process.chdir(ROOT);

const builds: Record<string, string> = { "": "-simulator", abroad: "" };
const prg = `bin/emface${suffix}${builds[mode ?? ""] ?? `-${mode}`}.prg`;
if (!fs.existsSync(prg)) {
    fail(
        `${prg} is missing. Run scripts/build.mts first, with the same options.`,
    );
}
const output = `bin/simulator${suffix}${mode ? `-${mode}` : ""}`;
const log = `${output}.log`;

const started: ProcessPromise[] = [];

/** Runs until the end of this script. Its output goes to the file, or can be read if there is none. */
function start(file: number | undefined, command: string, args: string[] = []) {
    const child = $({
        nothrow: true,
        // An own process group, so that stop() reaches its children too.
        detached: true,
        stdio: ["pipe", file ?? "pipe", file ?? "ignore"],
    })`${command.split(" ")} ${args}`;
    started.push(child);
    return child;
}

// A simulator left running blocks the port.
async function stop() {
    isStopping = true;
    for (const { pid } of started) {
        try {
            process.kill(-Number(pid));
        } catch {
            // It has already ended.
        }
    }
    await Promise.all(started);
}
let isStopping = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.once(signal, () => void stop().then(() => process.exit(1)));
}

/** The first line that the process prints, or undefined if it ends or takes too long. */
async function firstLine(child: ProcessPromise, seconds: number) {
    const line = async () => {
        for await (const text of child) {
            return text;
        }
        return undefined;
    };
    return Promise.race([line(), sleep(seconds * 1000).then(() => undefined)]);
}

const readLog = () => fs.readFile(log, "utf8");

async function simulate() {
    // Held until the pipe to cat closes, so also if this script is killed.
    const lock = start(undefined, "flock -w 60 bin/simulator.lock", [
        "sh",
        "-c",
        "echo locked; exec cat",
    ]);
    if (!(await firstLine(lock, 65))) {
        throw new Error("Another simulator run is in progress");
    }

    const window = await readWindow(device);
    const xvfb = start(
        undefined,
        "Xvfb -displayfd 1 -screen 0 1000x1000x24 -nolisten tcp",
    );
    const display = await firstLine(xvfb, 10);
    if (!display) {
        throw new Error("Xvfb did not start");
    }
    process.env["DISPLAY"] = `:${display.trim()}`;
    process.env["TZ"] ||= "Europe/Helsinki";

    const sdk = await sdkBin();
    const file = fs.openSync(log, "w");
    start(file, path.join(sdk, "simulator"));
    await waitFor(
        15,
        async () =>
            (
                await $({
                    nothrow: true,
                })`xdotool search --name ${"CIQ|Connect IQ"}`
            ).exitCode === 0,
    );
    // monkeydo stays attached to the app, so it is not waited for. Fails until the simulator listens.
    const monkeydo = async () => {
        const args = [prg, device, ...(mode === "test" ? ["-t"] : [])];
        for (let i = 0; i < 10 && !isStopping; i++) {
            const run = start(file, path.join(sdk, "monkeydo"), args);
            if ((await run).exitCode === 0) {
                return;
            }
            await sleep(1000);
        }
    };
    void monkeydo();

    if (mode === "test") {
        await waitFor(30, async () =>
            /^(PASSED|FAILED) \(/m.test(await readLog()),
        );
        const text = await readLog();
        console.log(text);
        if (!/^(PASSED|FAILED) \(/m.test(text)) {
            throw new Error("The tests did not finish. Try again.");
        }
        if (!/^PASSED \(/m.test(text)) {
            throw new Error("The tests did not pass");
        }
        return;
    }

    // The window grows from its empty size when the watch is loaded.
    const isLoaded = await waitFor(30, async () => {
        const { stdout } = await $({
            nothrow: true,
        })`import -window root -trim +repage -format %h info:-`;
        return Number(stdout) > window.height - 44;
    });
    if (!isLoaded) {
        throw new Error(`The app did not load, see ${log}`);
    }
    await sleep(Number(process.env["SIM_WAIT"] || 3) * 1000);
    const hold = Number(process.env["SIM_HOLD"] || 0);
    if (hold) {
        const [x, y] = [window.screenX + 195, window.screenY + hold];
        await $`xdotool mousemove ${x} ${y} mousedown 1`;
        await sleep(1500);
        await $`xdotool mouseup 1`;
        await sleep(1000);
    }
    const crop = `${window.width}x${window.height}+0+0`;
    await $`import -window root -crop ${crop} +repage ${output}.png`;
    console.log(`Saved ${ROOT}/${output}.png`);
    const crash = /^Error:.*(\n.*){0,2}/m.exec(await readLog());
    if (crash) {
        throw new Error(`${crash[0]}\nThe app crashed, see ${log}`);
    }
}

try {
    await simulate();
} catch (error) {
    await stop();
    fail(error instanceof Error ? error.message : String(error));
}
await stop();
process.exit();
