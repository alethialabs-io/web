// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Refreshes the FALLBACK copy of the beta programme (B1–B9): copies the JSON the public repo
// publishes every hour into content/releases/beta-programme.json. The site does not need this to
// stay current: it reads the published JSON live (lib/releases/live-goals.ts, cached for five
// minutes) and uses the committed copy only when that read fails. Run it BY HAND, now and then, so
// the fallback is not far behind, and commit the result. From apps/marketing:
//
//   tsx scripts/sync-beta-goals.ts            # fetch the published JSON and write the copy
//   tsx scripts/sync-beta-goals.ts --from F   # read a local file instead (for a dry look)
//
// The document is validated the way the site validates it, and must carry B1..B9 in order, before
// anything is written. A refusal stops it with a non-zero exit and NOTHING is written, so a
// malformed document never reaches the site. Needs nothing installed: the modules it uses import
// nothing but types.

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { betaGoalsFromProgramme } from "../lib/releases/beta-goals";
import { BETA_PROGRAMME_URL, readBetaProgramme } from "../lib/releases/beta-programme";

/** Where the JSON is written, relative to apps/marketing. */
const OUT = "content/releases/beta-programme.json";

/** The document's text: a local file when `--from` is given, otherwise the published asset. */
async function readSource(from: string | undefined): Promise<string> {
	if (from) return readFile(path.resolve(process.cwd(), from), "utf8");
	const res = await fetch(BETA_PROGRAMME_URL, { headers: { accept: "application/json" } });
	if (!res.ok) throw new Error(`fetching ${BETA_PROGRAMME_URL} answered ${res.status}`);
	return res.text();
}

/** Fetches, validates and writes. Exits non-zero, without writing, on any refusal. */
async function main(): Promise<void> {
	const { values } = parseArgs({ options: { from: { type: "string" } }, strict: true });
	const raw: unknown = JSON.parse(await readSource(values.from));
	const programme = readBetaProgramme(raw);
	const { snapshotAt, goals } = betaGoalsFromProgramme(programme, BETA_PROGRAMME_URL);
	await writeFile(path.resolve(process.cwd(), OUT), `${JSON.stringify(raw, null, 2)}\n`, "utf8");
	const met = goals.filter((g) => g.state === "met").map((g) => g.id);
	console.log(`beta goals at ${snapshotAt}: ${met.length} of ${goals.length} met (${met.join(", ") || "none"}), over ${programme.clouds.join(", ")}`);
}

main().catch((err: unknown) => {
	console.error(`stopped, nothing written: ${err instanceof Error ? err.message : "unknown error"}`);
	process.exit(1);
});
