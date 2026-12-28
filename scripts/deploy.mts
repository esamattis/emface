#!/usr/bin/env node
// Copies bin/emface.prg to GARMIN/Apps on the USB-connected watch and checks that it arrived.
import { $, fs } from "zx";
import { fail, ROOT, waitFor } from "./lib.mts";

process.chdir(ROOT);
process.env["LANG"] = "C.UTF-8";
const PRG = "bin/emface.prg";
if (!fs.existsSync(PRG)) {
    fail(`${PRG} is missing. Run scripts/build.mts first.`);
}
const { size } = fs.statSync(PRG);
// The MTP tools fail and print warnings also when they work, so only their output is used.
const mtp = $({ nothrow: true, timeout: "60s" });

// The watch sometimes gets stuck in Garmin's own USB mode, 091e:0003, which has no file storage.
// See "Stuck in the wrong USB mode" in .agents/skills/deploy/SKILL.md.
async function usbDevice() {
    const { stdout } = await $({ nothrow: true })`lsusb -d 091e:`;
    const match = /^Bus (\d+) Device (\d+): ID (\S+)/m.exec(stdout);
    return match
        ? {
              path: `/dev/bus/usb/${match[1]}/${match[2]}`,
              isStuck: match[3] === "091e:0003",
          }
        : undefined;
}

/** Waits until the watch is connected in another mode. The watch is gone for a moment when it switches. */
const waitForStorage = (seconds: number) =>
    waitFor(
        seconds,
        async () => {
            const device = await usbDevice();
            return device && !device.isStuck;
        },
        1000,
    );

// Same as unplugging for the USB connection, but does not cut the power. Node has no ioctl.
const RESET_USB = `
import fcntl, os, sys
USBDEVFS_RESET = 0x5514
fcntl.ioctl(os.open(sys.argv[1], os.O_WRONLY), USBDEVFS_RESET, 0)
`;

const device = await usbDevice();
if (!device) {
    fail("No Garmin device on USB. Is the watch plugged in?");
}
// It may have just been plugged in and still switch by itself.
if (device.isStuck && !(await waitForStorage(5))) {
    console.log(
        "The watch is in the wrong USB mode (091e:0003). Resetting its USB connection.",
    );
    const { path } = (await usbDevice()) ?? device;
    const reset = await $({
        nothrow: true,
    })`python3 -c ${RESET_USB} ${path}`;
    if (reset.exitCode !== 0) {
        console.error(`The USB reset failed. ${reset.stderr}`);
    }
    if (!(await waitForStorage(15))) {
        fail(
            "The watch is still in the wrong USB mode. Unplug it and plug it back in.",
        );
    }
    console.log("The watch switched to the right USB mode.");
}

const folders = (await mtp`mtp-folders`).stdout;
const apps = /^(\d+)\s+apps\s*$/im.exec(folders)?.[1];
if (!apps) {
    fail("GARMIN/Apps not found on the watch.");
}

/** The id and size of each emface.prg in the Apps folder. */
async function installed() {
    const { stdout } = await mtp`mtp-files`;
    return stdout
        .split(/^(?=File ID:)/m)
        .map((file) => ({
            id: /^File ID:\s*(\d+)/m.exec(file)?.[1] ?? "",
            name: /Filename:\s*(\S+)/.exec(file)?.[1]?.toLowerCase(),
            size: Number(/File size\s+(\d+)/.exec(file)?.[1]),
            parent: /Parent ID:\s*(\d+)/.exec(file)?.[1],
        }))
        .filter(({ name, parent }) => name === "emface.prg" && parent === apps);
}

// MTP allows duplicate names, so remove the previous copy first.
for (const { id } of await installed()) {
    await mtp`mtp-delfile -n ${id}`;
}

// mtp-sendfile can't resolve /GARMIN/Apps on this watch, but accepts the folder id.
const sent = await mtp`mtp-sendfile ${PRG} ${apps}/emface.prg`;
await fs.writeFile("bin/deploy.log", sent.stdall);

const copies = await installed();
if (copies.length !== 1 || copies[0]?.size !== size) {
    const found = copies.map((copy) => `${copy.size} bytes`).join(", ");
    fail(
        `Copy could not be confirmed. Found: ${found || "nothing"}, expected ${size} bytes. See bin/deploy.log.`,
    );
}
console.log(
    `OK: emface.prg is on the watch (${size} bytes). Unplug the watch to install it.`,
);
