// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SiteShell } from "@/components/site/site-shell";
import { OpenSourceSections } from "@/components/landing/open-source/page-sections";

/** The page's title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("openSource.meta");
	return { title: t("title"), description: t("description") };
}

/** The public open-source / self-hosting page, served at /open-source by the marketing zone. */
export default function OpenSourcePage() {
	return (
		<SiteShell>
			<OpenSourceSections />
		</SiteShell>
	);
}
