// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The beta's goals are the beta predicates B1–B9 (docs/beta/README.md in the public repo), and
 * their states are READ, never typed: the public repo's generated PROGRAMME.md evaluates them. The
 * site reads it live (live-goals.ts); content/releases/beta-goals.json is the fallback snapshot,
 * refreshed by hand with scripts/sync-beta-goals.ts.
 *
 * This module is the parser and the validator, with no imports, so the sync script runs it under
 * plain tsx with nothing installed. It refuses anything it does not recognise rather than guessing:
 * a missing section, a missing snapshot line, a row that is not B1..B9 in order, or a state word it
 * has not seen all throw.
 */

/** The generated roll-up the states come from: PROGRAMME.md on the public repo's main. */
export const BETA_PREDICATES_SOURCE = "https://raw.githubusercontent.com/alethialabs-io/alethialabs/main/PROGRAMME.md";

/** Where a reader checks the evidence: the same section, rendered on GitHub. */
export const BETA_PREDICATES_EVIDENCE_URL = "https://github.com/alethialabs-io/alethialabs/blob/main/PROGRAMME.md#beta-predicates--b1-to-b9";

/** The section heading the roll-up writes, exactly. */
export const BETA_SECTION_HEADING = "## Beta predicates — B1 to B9";

/** One beta predicate's id. */
export type BetaId = "B1" | "B2" | "B3" | "B4" | "B5" | "B6" | "B7" | "B8" | "B9";

/** The nine predicates, in order. */
export const BETA_IDS: readonly BetaId[] = ["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9"];

/** A predicate's state as the roll-up reports it. `not-measured` is not met (the roll-up's own rule). */
export type BetaState = "met" | "not-met" | "not-measured";

/** One predicate and its state. */
export interface BetaGoalState {
	id: BetaId;
	state: BetaState;
}

/** What content/releases/beta-goals.json holds. */
export interface BetaGoalsFile {
	/** The roll-up's snapshot instant, ISO 8601 UTC: when the predicates were last evaluated. */
	snapshotAt: string;
	/** The URL the states were read from. */
	source: string;
	goals: BetaGoalState[];
}

/** The state cell's text, mapped to a state. Anything else is refused. */
const STATE_CELLS: Record<string, BetaState> = {
	"✅ met": "met",
	"❌ not met": "not-met",
	"? not measured": "not-measured",
};

const SNAPSHOT_LINE = /Evaluated on this tree at the snapshot instant \*\*(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)\*\*/g;

/** Whether `id` is one of B1..B9. */
function isBetaId(id: string): id is BetaId {
	return BETA_IDS.some((b) => b === id);
}

/** Whether `iso` is a real UTC instant written as YYYY-MM-DDTHH:MM:SSZ. */
function isSnapshotInstant(iso: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(iso)) return false;
	const time = Date.parse(iso);
	return !Number.isNaN(time) && new Date(time).toISOString() === iso.replace("Z", ".000Z");
}

/** The cells of one Markdown table row, trimmed, without the outer pipes. */
function cells(line: string): string[] {
	return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

/** The lines of the beta section: from its heading to the next `## ` heading. Throws when it is absent or repeated. */
function betaSection(markdown: string): string[] {
	const lines = markdown.split(/\r?\n/);
	const starts = lines.flatMap((l, i) => (l.trim() === BETA_SECTION_HEADING ? [i] : []));
	if (starts.length !== 1) throw new Error(`expected exactly one "${BETA_SECTION_HEADING}" section, found ${starts.length}`);
	const start = (starts[0] ?? 0) + 1;
	const end = lines.findIndex((l, i) => i >= start && /^##\s/.test(l));
	return lines.slice(start, end === -1 ? undefined : end);
}

/**
 * Reads the B1–B9 states and the snapshot instant from PROGRAMME.md. Reads ONLY the beta section's
 * `| # | predicate | state |` table and its snapshot line. Throws on anything unexpected.
 */
export function parseBetaPredicates(markdown: string): { snapshotAt: string; goals: BetaGoalState[] } {
	const section = betaSection(markdown);

	const snapshots = [...section.join("\n").matchAll(SNAPSHOT_LINE)].map((m) => m[1] ?? "");
	if (snapshots.length !== 1) throw new Error(`expected one snapshot-instant line in the beta section, found ${snapshots.length}`);
	const snapshotAt = snapshots[0] ?? "";
	if (!isSnapshotInstant(snapshotAt)) throw new Error(`snapshot instant "${snapshotAt}" is not a real UTC instant`);

	const header = section.findIndex((l) => l.trim().startsWith("|") && cells(l).join("|") === "#|predicate|state");
	if (header === -1) throw new Error("the beta section has no | # | predicate | state | table");
	const separator = section[header + 1] ?? "";
	if (!/^\|[\s:|-]+\|$/.test(separator.trim())) throw new Error("the predicate table has no separator row under its header");

	const rows: string[] = [];
	for (const line of section.slice(header + 2)) {
		if (!line.trim().startsWith("|")) break;
		rows.push(line);
	}
	if (rows.length !== BETA_IDS.length) throw new Error(`expected ${BETA_IDS.length} predicate rows, found ${rows.length}`);

	const goals = rows.map((line, i): BetaGoalState => {
		const row = cells(line);
		if (row.length !== 3) throw new Error(`predicate row ${i + 1} has ${row.length} cells, expected 3: ${line.trim()}`);
		const [id = "", , stateCell = ""] = row;
		const expected = BETA_IDS[i];
		if (!isBetaId(id) || id !== expected) throw new Error(`predicate row ${i + 1} is "${id}", expected ${expected}`);
		const state = STATE_CELLS[stateCell];
		if (!state) throw new Error(`${id}: state "${stateCell}" is not one of ${Object.keys(STATE_CELLS).join(", ")}`);
		return { id, state };
	});
	return { snapshotAt, goals };
}

/** Whether `value` is one of the three states. */
function isBetaState(value: unknown): value is BetaState {
	return value === "met" || value === "not-met" || value === "not-measured";
}

/**
 * Checks a parsed beta-goals.json and returns it typed. Throws unless it holds a real snapshot
 * instant, a source URL, and exactly B1..B9 in order, each with a known state.
 */
export function readBetaGoalsFile(value: unknown): BetaGoalsFile {
	if (typeof value !== "object" || value === null) throw new Error("beta-goals.json is not an object");
	if (!("snapshotAt" in value) || typeof value.snapshotAt !== "string" || !isSnapshotInstant(value.snapshotAt)) {
		throw new Error("beta-goals.json: snapshotAt is not a UTC instant like 2026-12-03T10:43:10Z");
	}
	if (!("source" in value) || typeof value.source !== "string" || !value.source.startsWith("https://")) {
		throw new Error("beta-goals.json: source is not an https URL");
	}
	if (!("goals" in value) || !Array.isArray(value.goals) || value.goals.length !== BETA_IDS.length) {
		throw new Error(`beta-goals.json: goals is not a list of ${BETA_IDS.length}`);
	}
	const goals = value.goals.map((goal: unknown, i): BetaGoalState => {
		const expected = BETA_IDS[i];
		if (typeof goal !== "object" || goal === null || !("id" in goal) || !("state" in goal)) {
			throw new Error(`beta-goals.json: goal ${i + 1} has no id and state`);
		}
		const { id, state } = goal;
		if (typeof id !== "string" || !isBetaId(id) || id !== expected) throw new Error(`beta-goals.json: goal ${i + 1} is not ${expected}`);
		if (!isBetaState(state)) throw new Error(`beta-goals.json: ${id} has an unknown state`);
		return { id, state };
	});
	return { snapshotAt: value.snapshotAt, source: value.source, goals };
}
