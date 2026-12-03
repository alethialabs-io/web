// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { NextRelease } from "@/lib/releases/goals";

/**
 * The release being worked toward, shown on /releases, on the home page and at the foot of every
 * release post.
 *
 * THE FOUNDER SETS THESE. The site renders exactly what is written here and invents nothing: the
 * progress bar is the count of goals whose state is "met". Change a state only when there is
 * evidence a person can check, and say what it is in the comment beside it.
 *
 * The six goals are the draft taken from the beta predicates B1–B9 (docs/beta/README.md in the
 * app repo). The states below were set from the generated predicate roll-up in the harness
 * PROGRAMME.md, snapshot 2026-11-29T17:12:52Z.
 */
export const NEXT_RELEASE = {
	number: "0.4",
	title: "the public beta",
	// Hidden until the founder sets the real goals (ruling 2026-12-03: "the goals we will set once we
	// have done the rest here and everything is ready and tested"). The six below are drafts.
	published: false,
	goals: [
		{
			title: "Four clouds, one path",
			detail: "AWS, GCP, Azure and Hetzner, from sign-up to a running cluster",
			// B1 met: exactly the four clouds are offered. B2 not met: no golden-path record on
			// production for any of them yet.
			state: "in-progress",
		},
		{
			title: "The same path from the CLI and from an AI agent",
			detail: "Nothing that works only in the console",
			// B3: the CLI half is met on all four clouds (demos/proofs/<cloud>/20260930…); there is no
			// agent-path record on any cloud yet.
			state: "in-progress",
		},
		{
			title: "Legal set published",
			detail: "Including beta terms, at sealed versions",
			// B6: the register is sealed (terms at 2026-11-24); nothing yet records which terms version
			// carries the beta and no-SLA wording.
			state: "in-progress",
		},
		{
			title: "A full real-apply proof on every cloud",
			detail: "Every component, applied for real and verified",
			// B4: no successful bundle with `dimension: full` on any cloud.
			state: "not-started",
		},
		{
			title: "Paid plans open",
			detail: "Pro on sale, with a live purchase proven",
			// B5: PAID_MARKETS is empty and there is no live-billing record.
			state: "not-started",
		},
		{
			title: "Backups you can restore",
			detail: "A restore drill, run and recorded",
			// B7 met: off-box backups current, and the restore drill recorded in
			// docs/beta/evidence/b7/2026-11-23-restore-drill.md.
			state: "met",
		},
	],
} satisfies NextRelease;
