// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SiteShell } from "@/components/site/site-shell";
import { Wrap } from "@repo/brand/site-primitives";
import { ReleaseConfirm } from "@/components/releases/release-confirm";

/** The page's title and description, in the visitor's language. Not indexed. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("releases.confirm");
	return { title: t("metaTitle"), description: t("metaDescription"), robots: { index: false, follow: false } };
}

/**
 * The page a release-email confirmation email opens. The link carries its token in the fragment,
 * which only this page's script reads (lib/releases/subscribe.ts).
 */
export default function ReleaseConfirmRoute() {
	return (
		<SiteShell>
			<section style={{ position: "relative", overflow: "hidden", borderBottom: "1px solid var(--border)" }}>
				<div className="ah-grid-bg" />
				<Wrap style={{ position: "relative", paddingBlock: "96px 120px" }}>
					<div style={{ maxWidth: 520, marginInline: "auto" }}>
						<ReleaseConfirm />
					</div>
				</Wrap>
			</section>
		</SiteShell>
	);
}
