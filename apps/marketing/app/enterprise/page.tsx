// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SiteShell } from "@/components/site/site-shell";
import { EnterpriseSections } from "@/components/landing/enterprise/page-sections";

/** The page's title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("enterprise.meta");
	return { title: t("title"), description: t("description") };
}

/** The public enterprise page: the decision trace, why it matters, four pillars, Pro vs Enterprise, the pilot, contact. */
export default function EnterprisePage() {
	return (
		<SiteShell>
			<EnterpriseSections />
		</SiteShell>
	);
}
