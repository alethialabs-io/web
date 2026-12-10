// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { BetaProgramme, ProgrammeState } from "./beta-programme";

/**
 * The beta's goals are the beta predicates B1–B9 (docs/beta/README.md in the public repo), and
 * their states are READ, never typed: the public repo evaluates them and publishes the result as
 * JSON (beta-programme.ts). This module narrows that document to what the releases page and the
 * home card show: one state per goal, B1..B9 in order, and the instant they were checked.
 *
 * It refuses a document that does not carry exactly B1..B9 in order, rather than showing a partial
 * or reordered list: the curated copy (content/releases/beta-goals-copy.ts) is keyed by those nine.
 */

/** One beta predicate's id. */
export type BetaId = "B1" | "B2" | "B3" | "B4" | "B5" | "B6" | "B7" | "B8" | "B9";

/** The nine predicates, in order. */
export const BETA_IDS: readonly BetaId[] = ["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9"];

/** A predicate's state as the releases page shows it. `not-measured` is not met (the evaluator's own rule). */
export type BetaState = "met" | "not-met" | "not-measured";

/** One predicate and its state. */
export interface BetaGoalState {
	id: BetaId;
	state: BetaState;
}

/** The goals' states at one instant. */
export interface BetaGoalsFile {
	/** The evaluator's snapshot instant, ISO 8601 UTC: when the predicates were last evaluated. */
	snapshotAt: string;
	/** The URL the states were read from. */
	source: string;
	goals: BetaGoalState[];
}

/** The evaluator's state word, in the releases page's vocabulary. */
const STATE: Record<ProgrammeState, BetaState> = {
	met: "met",
	unmet: "not-met",
	unmeasured: "not-measured",
};

/**
 * The B1–B9 states from a published programme. Throws unless it holds a snapshot instant and
 * exactly B1..B9 in order.
 */
export function betaGoalsFromProgramme(programme: BetaProgramme, source: string): BetaGoalsFile {
	if (programme.derivedAt === null) throw new Error("the programme has no snapshot instant");
	const found = programme.predicates.map((p) => p.id).join(", ");
	if (programme.predicates.length !== BETA_IDS.length) throw new Error(`expected ${BETA_IDS.join(", ")}, found ${found}`);
	const goals = BETA_IDS.map((id, i): BetaGoalState => {
		const p = programme.predicates[i];
		if (p === undefined || p.id !== id) throw new Error(`expected ${BETA_IDS.join(", ")}, found ${found}`);
		return { id, state: STATE[p.state] };
	});
	return { snapshotAt: programme.derivedAt, source, goals };
}
