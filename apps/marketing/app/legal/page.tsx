// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SiteShell } from "@repo/brand/site-shell";
import { Eyebrow, PageOpen, Section } from "@repo/brand/site-sections";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { LEGAL_GROUPS, type LegalGroup, legalDocumentsIn } from "@/components/legal/legal-shell";

/** Each `/legal` group's key in the `legal.index.groups` catalogue. */
const GROUP_KEYS = {
	Policies: "policies",
	"Data protection": "dataProtection",
	Product: "product",
	Company: "company",
} as const satisfies Record<LegalGroup, string>;

/**
 * Each document's key in the `legal.documents` (its name) and `legal.index.descriptions` (its one
 * line) catalogues, by its path. A document added to `DOCUMENTS` without a key here still appears,
 * in the English the list carries.
 */
const DOCUMENT_KEYS = {
	"/privacy": "privacy",
	"/privacy/requests": "privacyRequests",
	"/terms": "terms",
	"/refunds": "refunds",
	"/acceptable-use": "acceptableUse",
	"/cookies": "cookies",
	"/legal/dpa": "dpa",
	"/legal/subprocessors": "subprocessors",
	"/legal/source": "source",
	"/legal/data-act": "dataAct",
	"/ai-transparency": "aiTransparency",
	"/consumer-rights": "consumerRights",
	"/imprint": "imprint",
	"/security": "security",
} as const satisfies Record<string, string>;

/** Whether `href` names a document the catalogue has words for. */
function hasDocumentKey(href: string): href is keyof typeof DOCUMENT_KEYS {
	return href in DOCUMENT_KEYS;
}

/** The index's title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("legal.index");
	return { title: t("title"), description: t("description") };
}

/**
 * The legal index: every document, grouped, with one line each.
 *
 * It reads the same list `LegalShell` cross-links from, so a document added
 * there appears here without a second edit. No `Reveal`: this is a page people
 * scan for one link, and nothing on it should arrive late.
 *
 * The index's own words follow the visitor's language; the documents it links to are the sealed
 * texts, each with its Bulgarian section where one exists.
 */
export default async function LegalIndexPage() {
	const [t, tDocs] = await Promise.all([getTranslations("legal.index"), getTranslations("legal.documents")]);
	return (
		<SiteShell>
			<PageOpen
				lines={[t("title")]}
				side={{
					kind: "lede",
					text: t("lede"),
				}}
			/>
			<Section>
				<div className="mb-10 flex justify-end">
					<LanguageSwitch />
				</div>
				<div className="grid grid-cols-1 gap-x-16 gap-y-14 sm:grid-cols-2">
					{LEGAL_GROUPS.map((group) => (
						<div key={group} className="min-w-0">
							<Eyebrow>{t(`groups.${GROUP_KEYS[group]}`)}</Eyebrow>
							<ul className="m-0 list-none space-y-5 p-0">
								{legalDocumentsIn(group).map((doc) => (
									<li key={doc.href}>
										<Link
											href={doc.href}
											className="font-grotesk text-[15px] font-semibold text-text-primary no-underline transition-colors hover:text-text-secondary"
										>
											{hasDocumentKey(doc.href) ? tDocs(DOCUMENT_KEYS[doc.href]) : doc.label}
										</Link>
										<p className="m-0 mt-1 max-w-[42ch] text-[13px] leading-[1.6] text-text-secondary">
											{hasDocumentKey(doc.href) ? t(`descriptions.${DOCUMENT_KEYS[doc.href]}`) : doc.description}
										</p>
									</li>
								))}
							</ul>
						</div>
					))}
				</div>
			</Section>
		</SiteShell>
	);
}
