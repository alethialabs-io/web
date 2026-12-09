// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The marketing 404, in the signed-off 404 form (spec §4, #7875): `[ 404 ]` in the mark's brackets,
// "Nothing here.", a reason line saying what is missing, and the ways out. Built on the shared `@repo/ui/error-state`, so a missing page
// reads the same here as in the console. A public page has no organization or cloud to mention.

import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@repo/ui/button";
import { ErrorState } from "@repo/ui/error-state";

// The tab title stays English in both languages: a not-found file exports static `metadata` only.
export const metadata: Metadata = { title: "Not found" };

/** The marketing app's 404 for unmatched URLs and any notFound(). */
export default function NotFound() {
	const t = useTranslations("errors.notFound");
	return (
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
	);
}
