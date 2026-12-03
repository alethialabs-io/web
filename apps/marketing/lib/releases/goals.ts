// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { BetaId, BetaState } from "./beta-goals";

/**
 * The goals of the release being worked toward. A release is cut when all of its goals are met,
 * never on a date, so the only progress the site shows is the count of goals that are met. The
 * beta's goals are the predicates B1–B9 and their states are read from the generated roll-up
 * (lib/releases/beta-goals.ts), never typed. Nothing here estimates, interpolates or rounds.
 */

/** Where one goal stands. Only `met` counts; `not-measured` is not met (the roll-up's own rule). */
export type GoalState = BetaState;

/** One goal of the next release. */
export interface ReleaseGoal {
	/** The predicate it is: "B7". */
	id: BetaId;
	/** A short name: "Backups you can restore, and public hosts up". */
	title: string;
	/** One line saying what "met" means, for a reader. */
	detail: string;
	state: GoalState;
}

/** The release being worked toward, and its goals. */
export interface NextRelease {
	/** The version it will take, SemVer: "1.0.0-beta.1". */
	version: string;
	/** Its name, without the version: "the public beta". */
	title: string;
	/** Whether the goals are shown on the site. While false, no page names the next release. */
	published: boolean;
	goals: ReleaseGoal[];
	/** When the goals' states were last evaluated, ISO UTC. A check date, never a launch date. */
	checkedAt: string;
	/** Where a reader checks each goal's evidence. */
	evidenceUrl: string;
}

/** How many goals are met, out of how many. */
export interface GoalCount {
	met: number;
	total: number;
}

/** Counts the goals that are `met`. Not met and not measured both count as not met. */
export function countGoals(goals: readonly Pick<ReleaseGoal, "state">[]): GoalCount {
	return { met: goals.filter((g) => g.state === "met").length, total: goals.length };
}

/** "2 of 9 goals met", or "1 of 1 goal met" for a single goal. */
export function goalCountLabel({ met, total }: GoalCount): string {
	return `${met} of ${total} ${total === 1 ? "goal" : "goals"} met`;
}

/**
 * The words a screen reader hears for a goal's state; the glyph beside it is decorative. Not
 * measured reads as not met: it is not met, and the site does not split hairs a reader cannot act on.
 */
export const GOAL_STATE_LABELS: Record<GoalState, string> = {
	met: "Met",
	"not-met": "Not met",
	"not-measured": "Not met",
};
