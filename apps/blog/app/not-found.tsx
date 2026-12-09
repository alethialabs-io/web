// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The blog 404, in the signed-off 404 form (spec §4, #7875): `[ 404 ]` in the mark's brackets,
// "Nothing here.", a reason line saying what is missing, and the ways out. Built on the shared `@repo/ui/error-state`, so a missing page
// reads the same here as in the console. A public page has no organization or cloud to mention.
// `/contact` is the marketing zone's page on the same origin, so it is a plain `<a>`: `next/link`
// would prefix this app's basePath (`/news`) and point at a page that does not exist.

import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@repo/ui/button";
import { ErrorState } from "@repo/ui/error-state";

/** The 404 page's title in the reader's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("errors.notFound");
	return { title: t("title") };
}

/** The blog app's 404 for unmatched URLs and any notFound(). */
export default async function NotFound() {
	const t = await getTranslations("errors.notFound");
	return (
		<ErrorState
			fullPage
			code="404"
			codeVariant="bracketed"
			title={t("heading")}
			description={t("description")}
			actions={
				<>
					<Button size="sm" nativeButton={false} render={<Link href="/" />}>
						{t("back")}
					</Button>
					{/* eslint-disable-next-line @next/next/no-html-link-for-pages -- another zone: `next/link` would prefix /news */}
					<Button size="sm" variant="outline" nativeButton={false} render={<a href="/contact" />}>
						{t("contact")}
					</Button>
				</>
			}
		/>
	);
}
