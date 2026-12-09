"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** Whether the document on this page carries a Bulgarian section (`#bg`); `null` until known. */
function useHasBulgarianSection(): boolean | null {
	const [present, setPresent] = useState<boolean | null>(null);
	useEffect(() => {
		setPresent(document.getElementById("bg") !== null);
	}, []);
	return present;
}

/**
 * The line a Bulgarian-speaking reader sees above a legal document.
 *
 * The sealed documents (`@alethialabs/legal`) are bilingual where Bulgarian law asks for it: Terms,
 * Refunds and Consumer rights carry their Bulgarian text in a `#bg` section of the same page, under
 * the same content hash; Privacy, Cookies and Acceptable use get theirs from a separate translation
 * module that the legal frame renders as `#bg`. The site never re-translates or rewrites them — this notice only points at
 * that section, or says plainly that a document exists in English only. It asks the DOCUMENT rather
 * than keeping a list of which pages have one, so a Bulgarian section added to a page is found
 * without an edit here.
 */
export function BulgarianVersionNotice() {
	const t = useTranslations("legal.bgNotice");
	const present = useHasBulgarianSection();
	if (present === null) return null;
	return (
		<p lang="bg" className="vx-eyebrow mt-3">
			{present ? (
				<>
					{t("hasBulgarian")}{" "}
					<a href="#bg" className="underline underline-offset-2">
						{t("toBulgarian")}
					</a>
				</>
			) : (
				t("englishOnly")
			)}
		</p>
	);
}
