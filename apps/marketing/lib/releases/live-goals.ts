// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { FALLBACK_BETA_GOALS, nextReleaseFrom } from "../../content/releases/next";
import { BETA_PREDICATES_SOURCE, parseBetaPredicates, type BetaGoalsFile } from "./beta-goals";
import type { NextRelease } from "./goals";

/**
 * The beta's goals, read live. The public repo's PROGRAMME.md (main) is fetched on the server and
 * cached for an hour, then parsed by the strict parser in beta-goals.ts. Fail-soft, the way News is
 * read from GitHub: a fetch that fails, answers non-2xx, or returns a file the parser refuses yields
 * the committed snapshot (content/releases/beta-goals.json) WHOLE. Never a mix of the two, never a
 * partial table, and never an error on the page.
 */

/** How long a fetched PROGRAMME.md is reused before it is read again, in seconds. */
export const BETA_GOALS_REVALIDATE_SECONDS = 3600;

/** The B1–B9 states: from main's PROGRAMME.md when it can be read and parsed, else the committed snapshot. */
export async function getBetaGoals(fetchImpl: typeof fetch = fetch): Promise<BetaGoalsFile> {
	try {
		const res = await fetchImpl(BETA_PREDICATES_SOURCE, {
			headers: { accept: "text/plain" },
			next: { revalidate: BETA_GOALS_REVALIDATE_SECONDS },
		});
		if (!res.ok) return FALLBACK_BETA_GOALS;
		const { snapshotAt, goals } = parseBetaPredicates(await res.text());
		return { snapshotAt, source: BETA_PREDICATES_SOURCE, goals };
	} catch {
		return FALLBACK_BETA_GOALS;
	}
}

/** The release being worked toward, with its goals' states read by {@link getBetaGoals}. */
export async function getNextRelease(fetchImpl: typeof fetch = fetch): Promise<NextRelease> {
	return nextReleaseFrom(await getBetaGoals(fetchImpl));
}
