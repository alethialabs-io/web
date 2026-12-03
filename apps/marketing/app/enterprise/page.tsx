// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { SiteShell } from "@repo/brand/site-shell";
import { EnterpriseSections } from "@/components/landing/enterprise/page-sections";

export const metadata: Metadata = {
	title: "Enterprise",
	description:
		"Every team, every cloud, every change, governed and proven: single sign-on with OIDC or SAML 2.0 mapped from your identity provider's groups, custom roles where a deny always wins, every change and every refused attempt on the record, hosted or inside your own perimeter.",
};

/** The public enterprise page: the decision trace, why it matters, four pillars, Pro vs Enterprise, the pilot, contact. */
export default function EnterprisePage() {
	return (
		<SiteShell>
			<EnterpriseSections />
		</SiteShell>
	);
}
