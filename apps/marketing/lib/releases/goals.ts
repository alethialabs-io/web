// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The goals of the release being worked toward. A release is cut when all of its goals are met,
 * never on a date, so the only progress the site shows is the count of goals a person has marked
 * met in content/releases/next.ts. Nothing here estimates, interpolates or rounds that count.
 */

/** Where one goal stands. Only `met` counts toward the release. */
export type GoalState = "met" | "in-progress" | "not-started";

/** One goal of the next release. */
export interface ReleaseGoal {
	/** A short name: "Backups you can restore". */
	title: string;
	/** One line saying what "met" means for this goal. */
	detail: string;
	state: GoalState;
}

/** The release being worked toward, and its goals. */
export interface NextRelease {
	/** "0.4": major.minor, the number the release will take. */
	number: string;
	/** Its name, without the number: "the public beta". */
	title: string;
	/**
	 * Whether the goals are shown on the site. false until the founder sets the real goals for this
	 * release: while it is false, no page names the next release or counts its goals.
	 */
	published: boolean;
	goals: ReleaseGoal[];
}

/** How many goals are met, out of how many. */
export interface GoalCount {
	met: number;
	total: number;
}

/** Counts the goals marked `met`. In-progress goals count as not met. */
export function countGoals(goals: readonly ReleaseGoal[]): GoalCount {
	return { met: goals.filter((g) => g.state === "met").length, total: goals.length };
}

/** "3 of 6 goals met", or "1 of 1 goal met" for a single goal. */
export function goalCountLabel({ met, total }: GoalCount): string {
	return `${met} of ${total} ${total === 1 ? "goal" : "goals"} met`;
}

/** The words a screen reader hears for a goal's state; the glyph beside it is decorative. */
export const GOAL_STATE_LABELS: Record<GoalState, string> = {
	met: "Met",
	"in-progress": "In progress",
	"not-started": "Not started",
};
