// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { BETA_PREDICATES_EVIDENCE_URL, readBetaGoalsFile } from "../../lib/releases/beta-goals";
import type { NextRelease } from "../../lib/releases/goals";
import { BETA_GOAL_COPY } from "./beta-goals-copy";
import betaGoalsJson from "./beta-goals.json";

/**
 * The release being worked toward, shown on /releases, on the home page and at the foot of the
 * latest release post.
 *
 * Alethia 1.0 Beta 1, the public beta: the December and January work, shipped together (founder
 * ruling 2026-12-03). Its goals are the beta predicates B1–B9. Their states are NOT written here:
 * beta-goals.json is generated from the public repo's PROGRAMME.md by scripts/sync-beta-goals.ts
 * (daily, .github/workflows/sync-beta-goals.yml), and the words a reader sees are curated in
 * beta-goals-copy.ts. No date appears anywhere: it ships when all nine are met.
 */
const betaGoals = readBetaGoalsFile(betaGoalsJson);

export const NEXT_RELEASE = {
	version: "1.0.0-beta.1",
	title: "the public beta",
	published: true,
	goals: betaGoals.goals.map(({ id, state }) => ({ id, state, ...BETA_GOAL_COPY[id] })),
	checkedAt: betaGoals.snapshotAt,
	evidenceUrl: BETA_PREDICATES_EVIDENCE_URL,
} satisfies NextRelease;
