// Shared by the other scripts.
import { homedir } from "node:os";
import { parseArgs } from "node:util";
import { $, fs, path } from "zx";

export const ROOT = path.join(import.meta.dirname, "..");
export const CONFIG =
    process.env["EMFACE_CONFIG"] || path.join(homedir(), ".config/emface");
const DEFAULT_DEVICE = "vivoactive5";

export function fail(message: string, code = 1): never {
    console.error(message);
    process.exit(code);
}

/** Exits with the message of an expected error, without a stack trace. */
export function check<T>(run: () => T): T {
    try {
        return run();
    } catch (error) {
        return fail(error instanceof Error ? error.message : String(error), 2);
    }
}

/**
 * Reads the mode, such as --demo, and --device from the command line. The files of the vívoactive 5
 * have plain names, such as emface-demo.prg, and others have the id, such as emface-fr165-demo.prg.
 */
export function parseOptions(modes: string[]) {
    const { values } = check(() =>
        parseArgs({
            options: {
                device: { type: "string", default: DEFAULT_DEVICE },
                ...Object.fromEntries(
                    modes.map((name) => [name, { type: "boolean" } as const]),
                ),
            },
        }),
    );
    const device = String(values.device);
    const chosen = modes.filter((name) => name in values);
    if (chosen.length > 1) {
        fail("Choose only one mode.", 2);
    }
    const manifest = fs.readFileSync(path.join(ROOT, "manifest.xml"), "utf8");
    if (!manifest.includes(`<iq:product id="${device}"/>`)) {
        fail(`Not in manifest.xml: ${device}`, 2);
    }
    return {
        mode: chosen[0],
        device,
        suffix: device === DEFAULT_DEVICE ? "" : `-${device}`,
    };
}

export async function sdkBin(): Promise<string> {
    const { stdout } = await $`connect-iq-sdk-manager sdk current-path --bin`;
    return stdout.trim();
}

/**
 * The size of the simulator window, and where the screen of the watch starts in it. The window has the
 * picture of the watch between a menu and a status bar.
 */
export async function readWindow(device: string) {
    const MENU = 26;
    const STATUS_BAR = 21;
    const files = path.join(
        homedir(),
        ".Garmin/ConnectIQ/Devices",
        device,
        "simulator.json",
    );
    if (!fs.existsSync(files)) {
        fail(
            `No device files for ${device}. See .agents/skills/setup-dev-env/SKILL.md.`,
        );
    }
    const { image, display } = await fs.readJson(files);
    const picture = path.join(path.dirname(files), image);
    const size = await $`identify -format ${"%w %h"} ${picture}`;
    const [width = 0, height = 0] = size.stdout.split(" ").map(Number);
    return {
        width,
        height: MENU + height + STATUS_BAR,
        screenX: Number(display.location.x) + 1,
        screenY: Number(display.location.y) + MENU,
    };
}

/** Polls until the check returns something truthy. Returns undefined if it takes too long. */
export async function waitFor<T>(
    seconds: number,
    poll: () => T | Promise<T>,
    interval = 250,
): Promise<T | undefined> {
    const end = Date.now() + seconds * 1000;
    do {
        const result = await poll();
        if (result) {
            return result;
        }
        await new Promise((resolve) => setTimeout(resolve, interval));
    } while (Date.now() < end);
    return undefined;
}
