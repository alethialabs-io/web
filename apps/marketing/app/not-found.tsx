// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The marketing 404, in the signed-off 404 form (spec §4, #7875): `[ 404 ]` in the mark's brackets,
// "Nothing here.", a reason line saying what is missing, and the ways out. Built on the shared `@repo/ui/error-state`, so a missing page
// reads the same here as in the console. A public page has no organization or cloud to mention.

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@repo/ui/button";
import { ErrorState } from "@repo/ui/error-state";

// The tab title stays English in both languages: a not-found file exports static `metadata` only.
/**
 * The marketing app's 404 for unmatched URLs and any notFound().
 *
 * The tab title is a React `<title>` rather than an exported `metadata`: a static `metadata` cannot
 * follow the visitor's language, and React 19 hoists this one into the document head. It spells out
 * the " · Alethia" suffix the root layout's title template would have added.
 */
export default function NotFound() {
	const t = useTranslations("errors.notFound");
	return (
		<>
			<title>{`${t("tabTitle")} · Alethia`}</title>
			<ErrorState
				fullPage
				code="404"
				codeVariant="bracketed"
				title={t("title")}
				description={t("description")}
				actions={
					<>
						<Button size="sm" nativeButton={false} render={<Link href="/" />}>
							{t("home")}
						</Button>
						<Button size="sm" variant="outline" nativeButton={false} render={<Link href="/contact" />}>
							{t("contact")}
						</Button>
					</>
				}
			/>
		</>
	);
}
