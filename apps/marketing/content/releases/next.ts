// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { betaGoalsFromProgramme, type BetaGoalsFile } from "../../lib/releases/beta-goals";
import { BETA_PROGRAMME_URL, readBetaProgramme, type BetaProgramme } from "../../lib/releases/beta-programme";
import type { NextRelease } from "../../lib/releases/goals";
import type { Locale } from "../../i18n/locales";
import { BETA_GOAL_COPY, BETA_GOAL_COPY_BG } from "./beta-goals-copy";
import betaProgrammeJson from "./beta-programme.json";

/**
 * The release being worked toward, shown on /releases, on the home page and at the foot of the
 * latest release post.
 *
 * Alethia 1.0 Beta 1, the public beta: the December and January work, shipped together (founder
 * ruling 2026-12-03). Its goals are the beta predicates B1–B9. Their states are NOT written here:
 * the site reads them live from the JSON the public repo publishes every hour (getNextRelease() in
 * lib/releases/live-goals.ts, cached for five minutes), and falls back to beta-programme.json, the
 * last copy refreshed by hand with scripts/sync-beta-goals.ts. The words a reader sees are curated in
 * beta-goals-copy.ts. No date appears anywhere: it ships when all nine are met.
 */
export const NEXT_RELEASE_PLAN = {
	version: "1.0.0-beta.1",
	title: "the public beta",
	published: true,
} satisfies Pick<NextRelease, "version" | "title" | "published">;

/** Where a reader checks each goal's evidence: the beta page, which links every goal to its proof. */
export const BETA_PAGE_PATH = "/beta";

/** The committed copy of the published programme: the fallback when the live read fails. */
export const FALLBACK_BETA_PROGRAMME: BetaProgramme = readBetaProgramme(betaProgrammeJson);

/** The committed snapshot of the B1–B9 states, from {@link FALLBACK_BETA_PROGRAMME}. */
export const FALLBACK_BETA_GOALS: BetaGoalsFile = betaGoalsFromProgramme(FALLBACK_BETA_PROGRAMME, BETA_PROGRAMME_URL);

/** The release being worked toward, with its goals' states taken from `goals`. */
export function nextReleaseFrom(goals: BetaGoalsFile): NextRelease {
	return {
		...NEXT_RELEASE_PLAN,
		goals: goals.goals.map(({ id, state }) => ({ id, state, ...BETA_GOAL_COPY[id] })),
		checkedAt: goals.snapshotAt,
		evidenceUrl: BETA_PAGE_PATH,
	};
}

/** The next release's name in Bulgarian ("the public beta"). */
const NEXT_RELEASE_TITLE_BG = "публичната бета";

/**
 * `next` in `locale`: for Bulgarian, its name and each goal's title and detail in Bulgarian. The
 * goals' states, the check date and the evidence link are the same in every language.
 */
export function localizeNextRelease(next: NextRelease, locale: Locale): NextRelease {
	if (locale === "en") return next;
	return {
		...next,
		title: next.version === NEXT_RELEASE_PLAN.version ? NEXT_RELEASE_TITLE_BG : next.title,
		goals: next.goals.map((goal) => ({ ...goal, ...BETA_GOAL_COPY_BG[goal.id] })),
	};
}
