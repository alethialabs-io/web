// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { BetaId } from "../../lib/releases/beta-goals";

/**
 * What each beta goal says to a reader. Curated here, in plain English; the predicates themselves
 * (what is measured, by which instrument, what counts as a pass) are defined in docs/beta/README.md
 * in the public repo, and their states come from beta-goals.json, which nobody types.
 *
 * Change the words freely. Never change what a goal MEANS here: if a predicate's definition moves,
 * the copy follows the definition, not the other way round.
 */
export const BETA_GOAL_COPY: Record<BetaId, { title: string; detail: string }> = {
	B1: {
		title: "Four clouds",
		detail: "AWS, GCP, Azure and Hetzner, and no others, offered the same way",
	},
	B2: {
		title: "Sign-up to running cluster, on production",
		detail: "A new account on each cloud signs up, deploys a project, sees it running and destroys it",
	},
	B3: {
		title: "The same path from the CLI and from an AI agent",
		detail: "On every cloud, with a person approving the agent's deploy",
	},
	B4: {
		title: "A full real apply, proven on every cloud",
		detail: "The largest configuration with every add-on, applied to a real account and converged",
	},
	B5: {
		title: "Paid plans open",
		detail: "On sale, with a purchase, a renewal, a refund and a tax invoice seen working live",
	},
	B6: {
		title: "Beta terms published",
		detail: "Every legal document at a sealed version, with the Terms covering the beta",
	},
	B7: {
		title: "Backups you can restore, and public hosts up",
		detail: "Fresh off-site backups, a timed restore drill, and the public hosts checked after each deploy",
	},
	B8: {
		title: "Self-hosted and enterprise editions meet the bar",
		detail: "Hosted, self-hosted and enterprise each pass their own checks",
	},
	B9: {
		title: "Nothing left running, nightly green",
		detail: "Tests leave no cloud resources behind, and the nightly run passes on all four clouds",
	},
};
