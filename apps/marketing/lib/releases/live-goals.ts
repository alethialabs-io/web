// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { FALLBACK_BETA_GOALS, FALLBACK_BETA_PROGRAMME, nextReleaseFrom } from "../../content/releases/next";
import { betaGoalsFromProgramme, type BetaGoalsFile } from "./beta-goals";
import { BETA_PROGRAMME_URL, readBetaProgramme, type BetaProgramme } from "./beta-programme";
import type { NextRelease } from "./goals";

/**
 * The beta's goals, read live. The public repo publishes its evaluation of B1–B9 every hour as one
 * JSON document at a fixed URL (beta-programme.ts); it is fetched on the server and reused for five
 * minutes. Fail-soft, the way News is read from GitHub: a fetch that fails, answers non-2xx, or
 * returns a document the validator refuses yields the committed snapshot
 * (content/releases/beta-programme.json) WHOLE. Never a mix of the two, never a partial table, and
 * never an error on the page.
 */

/** How long a fetched document is reused before it is read again, in seconds. It is republished hourly. */
export const BETA_GOALS_REVALIDATE_SECONDS = 300;

/** A programme, and whether it is the live document or the committed fallback. */
export interface ProgrammeRead {
	programme: BetaProgramme;
	live: boolean;
}

/** The published programme when it can be read and validated, else the committed snapshot. */
export async function getBetaProgramme(fetchImpl: typeof fetch = fetch): Promise<ProgrammeRead> {
	try {
		const res = await fetchImpl(BETA_PROGRAMME_URL, {
			headers: { accept: "application/json" },
			next: { revalidate: BETA_GOALS_REVALIDATE_SECONDS },
		});
		if (!res.ok) return { programme: FALLBACK_BETA_PROGRAMME, live: false };
		return { programme: readBetaProgramme(await res.json()), live: true };
	} catch {
		return { programme: FALLBACK_BETA_PROGRAMME, live: false };
	}
}

/** The B1–B9 states: from the published programme when it can be read, else the committed snapshot. */
export async function getBetaGoals(fetchImpl: typeof fetch = fetch): Promise<BetaGoalsFile> {
	const { programme, live } = await getBetaProgramme(fetchImpl);
	if (!live) return FALLBACK_BETA_GOALS;
	try {
		return betaGoalsFromProgramme(programme, BETA_PROGRAMME_URL);
	} catch {
		return FALLBACK_BETA_GOALS;
	}
}

/** The release being worked toward, with its goals' states read by {@link getBetaGoals}. */
export async function getNextRelease(fetchImpl: typeof fetch = fetch): Promise<NextRelease> {
	return nextReleaseFrom(await getBetaGoals(fetchImpl));
}
