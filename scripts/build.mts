#!/usr/bin/env node
// Builds bin/emface.prg for the watch, and bin/emface-simulator.prg, which is the same but in
// Helsinki. Creates the signing key and the API token outside the repo on first use. The token and the
// address of the Worker are compiled into the builds, so do not publish them.
//   --demo  builds bin/emface-demo.prg with made-up prices that show every color
//   --test  builds bin/emface-test.prg with the unit tests
//   --device <id>  builds for another watch in manifest.xml, together with any of the above. The id
//           is added to the names, such as bin/emface-fr165.prg and bin/emface-fr165-demo.prg.
import { generateKeyPairSync } from "node:crypto";
import { $, fs, path } from "zx";
import { readToken, readWorkerUrl } from "./config.mts";
import { check, CONFIG, parseOptions, ROOT, sdkBin } from "./lib.mts";

const { mode, device, suffix } = parseOptions(["demo", "test"]);
process.chdir(ROOT);

const key = process.env["EMFACE_KEY"] || path.join(CONFIG, "developer_key.der");
if (!fs.existsSync(key)) {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 4096 });
    await fs.mkdirp(path.dirname(key));
    await fs.writeFile(
        key,
        privateKey.export({ type: "pkcs8", format: "der" }),
        { mode: 0o600 },
    );
    console.log(`Created signing key ${key}`);
}

// Moved into place, because another build may be reading it.
const generated = `bin/token.${process.pid}`;
await fs.mkdirp("bin/generated");
await fs.writeFile(
    generated,
    `// Written by scripts/build.mts. Never commit this.
(:background)
module Token {
    const WATCH = "${readToken("watch")}";
}
(:background)
module Worker {
    const URL = "${check(readWorkerUrl)}";
}
`,
    { mode: 0o600 },
);
await fs.rename(generated, "bin/generated/Token.mc");

const monkeyc = path.join(await sdkBin(), "monkeyc");

async function build(jungle: string, name: string, args: string[] = []) {
    // The compiler keeps intermediate files next to its output, so parallel builds need own directories.
    const work = `bin/build/${name}`;
    const out = `bin/${name}.prg`;
    await fs.mkdirp(work);
    // A failed build must not leave an old app to be run or deployed.
    await fs.rm(out, { force: true });
    const { exitCode } = await $({
        stdio: "inherit",
        nothrow: true,
    })`${monkeyc} -f ${jungle} -d ${device} -o ${work}/emface.prg -y ${key} -w -l 2 ${args}`;
    if (exitCode === 0) {
        await fs.copy(`${work}/emface.prg`, out);
    } else {
        process.exitCode = 1;
    }
}

const name = `emface${suffix}`;
if (mode === "demo") {
    await build("demo.jungle", `${name}-demo`);
} else if (mode === "test") {
    await build("monkey.jungle", `${name}-test`, ["-t"]);
} else {
    await Promise.all([
        build("monkey.jungle", name),
        build("simulator.jungle", `${name}-simulator`),
    ]);
}
