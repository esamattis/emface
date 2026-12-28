#!/usr/bin/env node
// Prints a token of the Worker API. Creates it outside the repo on first use.
//   watch  compiled into the watch face, reads the data
//   car    for the system that sends the state of the car, such as Home Assistant
import { readToken, TOKENS } from "./config.mts";
import { fail } from "./lib.mts";

const name = TOKENS.find((token) => token === process.argv[2]);
if (!name) {
    fail(`Usage: scripts/token.mts ${TOKENS.join("|")}`, 2);
}
console.log(readToken(name));
