// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { SiteShell } from "@/components/site/site-shell";
import { EditorialStatement } from "@/components/landing/editorial";
import { BetaProgrammeView } from "@/components/beta/beta-programme-view";
import { OpenFromHash } from "@/components/beta/open-from-hash";
import { getBetaProgramme } from "@/lib/releases/live-goals";

/**
 * Re-render as often as the document is re-read (BETA_GOALS_REVALIDATE_SECONDS). Next requires a
 * literal here; tests/beta.test.ts holds the two equal.
 */
export const revalidate = 300;

export const metadata: Metadata = {
	title: "Beta programme",
	description:
		"The goals Alethia 1.0 Beta 1 ships on, checked every hour against public evidence: each goal, each cloud, the reason for each verdict and the proof behind it.",
};

/**
 * /beta: the beta programme, live. Reads the evaluation the public repo publishes every hour
 * (lib/releases/live-goals.ts), falling back whole to the committed copy. English only.
 */
export default async function BetaPage() {
	const { programme, live } = await getBetaProgramme();
	return (
		<SiteShell>
			<EditorialStatement
				lead="The beta ships when every goal is met."
				rest="Not on a date. Each goal is checked against evidence anyone can open, on every cloud we offer."
			/>
			<BetaProgrammeView programme={programme} live={live} />
			<OpenFromHash />
		</SiteShell>
	);
}
