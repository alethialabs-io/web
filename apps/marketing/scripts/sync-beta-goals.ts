// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Refreshes the FALLBACK snapshot of the beta predicates' states (B1–B9): copies them from the
// public repo's generated PROGRAMME.md into content/releases/beta-goals.json. The site does not need
// this to stay current: it reads PROGRAMME.md live (lib/releases/live-goals.ts, cached for an hour)
// and uses the JSON only when that read fails. Run it BY HAND, now and then, so the fallback is not
// far behind, and commit the result. From apps/marketing:
//
//   tsx scripts/sync-beta-goals.ts            # fetch main's PROGRAMME.md and write the JSON
//   tsx scripts/sync-beta-goals.ts --from F   # read a local copy instead (for a dry look)
//
// It reads ONLY the "## Beta predicates — B1 to B9" section: its snapshot-instant line and its
// `| # | predicate | state |` table. Anything missing or unexpected stops it with a non-zero exit
// and NOTHING is written, so a malformed roll-up never reaches the site. It never guesses a state.
// Needs nothing installed: the parser it uses has no imports.

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { BETA_PREDICATES_SOURCE, parseBetaPredicates, readBetaGoalsFile, type BetaGoalsFile } from "../lib/releases/beta-goals";

/** Where the JSON is written, relative to apps/marketing. */
const OUT = "content/releases/beta-goals.json";

/** The roll-up's text: a local file when `--from` is given, otherwise main's PROGRAMME.md. */
async function readSource(from: string | undefined): Promise<string> {
	if (from) return readFile(path.resolve(process.cwd(), from), "utf8");
	const res = await fetch(BETA_PREDICATES_SOURCE, { headers: { accept: "text/plain" } });
	if (!res.ok) throw new Error(`fetching ${BETA_PREDICATES_SOURCE} answered ${res.status}`);
	return res.text();
}

/** Fetches, parses and writes. Exits non-zero, without writing, on any refusal. */
async function main(): Promise<void> {
	const { values } = parseArgs({ options: { from: { type: "string" } }, strict: true });
	const { snapshotAt, goals } = parseBetaPredicates(await readSource(values.from));
	const file: BetaGoalsFile = { snapshotAt, source: BETA_PREDICATES_SOURCE, goals };
	// The same check the site runs at build time, so what is written is what the site accepts.
	readBetaGoalsFile(JSON.parse(JSON.stringify(file)));
	await writeFile(path.resolve(process.cwd(), OUT), `${JSON.stringify(file, null, 2)}\n`, "utf8");
	const met = goals.filter((g) => g.state === "met").map((g) => g.id);
	console.log(`beta goals at ${snapshotAt}: ${met.length} of ${goals.length} met (${met.join(", ") || "none"})`);
}

main().catch((err: unknown) => {
	console.error(`stopped, nothing written: ${err instanceof Error ? err.message : "unknown error"}`);
	process.exit(1);
});
