// The tokens and the address of the Worker, which are kept outside the repo.
import { randomBytes } from "node:crypto";
import { fs, path } from "zx";
import { CONFIG } from "./lib.mts";

export const TOKENS = ["watch", "car"] as const;
export type TokenName = (typeof TOKENS)[number];

/** Creates the token on first use. */
export function readToken(name: TokenName): string {
    const file = path.join(CONFIG, `${name}_token`);
    if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
        fs.mkdirpSync(CONFIG);
        fs.writeFileSync(file, `${randomBytes(32).toString("hex")}\n`, {
            mode: 0o600,
        });
        console.error(
            `Created token ${file}. Run scripts/upload-token-checksums.mts to take it into use.`,
        );
    }
    return fs.readFileSync(file, "utf8").trim();
}

const URL_FILE = path.join(CONFIG, "worker_url");

export const hasWorkerUrl = () => fs.existsSync(URL_FILE);

/** The address of the Worker, without a slash at the end. */
export function readWorkerUrl(): string {
    const url = hasWorkerUrl()
        ? fs.readFileSync(URL_FILE, "utf8").trim().replace(/\/$/, "")
        : "";
    if (!url) {
        throw new Error(
            `Save the address of your Worker to ${URL_FILE}. See .agents/skills/deploy-worker/SKILL.md.`,
        );
    }
    if (!/^https:\/\/[A-Za-z0-9.-]+$/.test(url)) {
        throw new Error(
            `The address in ${URL_FILE} must be like https://emface.example.com, without a path.`,
        );
    }
    return url;
}
