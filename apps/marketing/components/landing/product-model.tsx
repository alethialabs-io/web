// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslations } from "next-intl";
import { GITHUB_REPO_URL } from "@/lib/site";

/** Where the sentence leads. Docs and signup belong to other zones, so every link is a plain anchor. */
const LINKS = [
	{ key: "pricing", href: "/pricing" },
	{ key: "signup", href: "/signup" },
	{ key: "docs", href: "/docs" },
	{ key: "source", href: GITHUB_REPO_URL },
] as const;

/** What Alethia is and how it is sold, in one plain sentence, with the four places to go next. */
export function ProductModel() {
	const t = useTranslations("common.model");
	return (
		<div>
			<p className="m-0 max-w-[72ch] text-ui-lg text-text-secondary">{t("line")}</p>
			<ul aria-label={t("label")} className="mt-3 mb-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
				{LINKS.map(({ key, href }) => (
					<li key={key}>
						<a href={href} className="text-ui-lg text-text-primary underline-offset-4 hover:underline">
							{t(key)}
						</a>
					</li>
				))}
			</ul>
		</div>
	);
}
