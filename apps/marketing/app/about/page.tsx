// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/locales";
import { getTranslations } from "next-intl/server";
import { LEGAL_ENTITY } from "@repo/legal/entity";
import { RELEASE_STAGE } from "@repo/legal/launch";
import { FOUNDER_PROFILES } from "@/lib/site";
import { ProductModel } from "@/components/landing/product-model";
import { SiteShell } from "@/components/site/site-shell";
import { Band, Eyebrow, PageClose, PageOpen, Section } from "@repo/brand/site-sections";
import { Wrap } from "@repo/brand/site-primitives";
import { Reveal } from "@/components/landing/reveal";

/** The page's title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("about.meta");
	return { title: t("title"), description: t("description") };
}

/**
 * The founder photo, as the browser requests it and as it sits on disk.
 *
 * It lives under `mkt-assets/` because that prefix is the only static path the
 * edge routes to this app: Caddy and `marketing-zones.json` send `/about` (exact)
 * here and everything below `/about/` to the console, so a file served at
 * `/about/<name>.jpg` would never reach us. The file is committed in this app's
 * `public/mkt-assets/about/`; `scripts/sync-public-assets.mjs` copies the shared
 * icons from @repo/assets beside it and leaves `mkt-assets/` alone.
 */
const FOUNDER_PHOTO_URL = "/mkt-assets/about/borislav-borisov.jpg";
const FOUNDER_PHOTO_FILE = join(process.cwd(), "public", "mkt-assets", "about", "borislav-borisov.jpg");

/** Links under the founder's name. All leave the site. */
const FOUNDER_LINKS: { label: string; href: string }[] = [
	{ label: "LinkedIn", href: FOUNDER_PROFILES.linkedin },
	{ label: "GitHub", href: FOUNDER_PROFILES.github },
];

/** A company fact's label, by key in `about.company`. */
type FactLabel = "founded" | "business" | "stage" | "legalName" | "legalForm" | "registration" | "office";

/**
 * Company facts in the page's language. The first three say what kind of company this is (a
 * software startup selling one product by subscription), for a reader deciding that in seconds;
 * the stage is `RELEASE_STAGE`, the same constant the home page's stage badge shows. The rest are
 * read from the same record the imprint publishes, which carries the legal form and the registered
 * office in Bulgarian too.
 */
function companyFacts(locale: Locale, t: (key: "foundedValue" | "businessValue") => string): { label: FactLabel; value: string }[] {
	const bg = locale === "bg";
	return [
		{ label: "founded", value: t("foundedValue") },
		{ label: "business", value: t("businessValue") },
		{ label: "stage", value: RELEASE_STAGE },
		{ label: "legalName", value: `${LEGAL_ENTITY.legalName} (${LEGAL_ENTITY.legalNameBulgarian})` },
		{ label: "legalForm", value: bg ? LEGAL_ENTITY.legalFormBulgarian : LEGAL_ENTITY.legalForm },
		{ label: "registration", value: LEGAL_ENTITY.registrationNumber },
		{ label: "office", value: bg ? LEGAL_ENTITY.registeredAddressBulgarian : LEGAL_ENTITY.registeredAddress },
	];
}

/** Opening: the headline and one sentence on what the company is. */
function Hero() {
	const t = useTranslations("about.hero");
	return <PageOpen lines={[t("line1"), t("line2")]} side={{ kind: "lede", text: t("lede") }} />;
}

/** How the product is sold, in one sentence, with where to go next. */
function Model() {
	return (
		<section className="pb-16 max-[640px]:pb-10">
			<Wrap>
				<ProductModel />
			</Wrap>
		</section>
	);
}

/**
 * The founder block. The photo is rendered only once the file exists — until
 * the maintainer supplies it there is no placeholder, no initials and no stock
 * or generated image in its place (packages/brand/README.md: no stock or
 * AI-generated assets). The check runs on the server, at build or request time;
 * the standalone server chdirs into this app, so `public/` resolves either way.
 */
function Founder() {
	const t = useTranslations("about.founder");
	const hasPhoto = existsSync(FOUNDER_PHOTO_FILE);
	return (
		<Section>
			<Eyebrow>{t("eyebrow")}</Eyebrow>
			<div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:gap-12">
				{hasPhoto ? (
					// A plain <img>, not next/image: the optimiser's endpoint is not one of the
					// paths the edge routes to this app, and one fixed-size portrait does not
					// need it.
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={FOUNDER_PHOTO_URL}
						alt={t("name")}
						width={160}
						height={160}
						className="shrink-0 rounded-[var(--radius-lg)] border border-[var(--border)] object-cover grayscale"
						style={{ width: 160, height: 160 }}
					/>
				) : null}
				<div className="min-w-0">
					<h2
						className="font-grotesk text-display-sm font-bold tracking-[-0.025em] text-text-primary"
						style={{ margin: "0 0 10px", lineHeight: 1.02 }}
					>
						{t("name")}
					</h2>
					<p className="m-0 mb-5 text-[13px] text-text-tertiary">
						{t("role")}
					</p>
					<p className="m-0 max-w-[52ch] text-[13.5px] leading-[1.65] text-text-secondary">
						{t("studied")}
						<br />
						{t("based")}
					</p>
					<ul className="mt-6 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
						{FOUNDER_LINKS.map((link) => (
							<li key={link.href}>
								<a
									href={link.href}
									target="_blank"
									rel="noreferrer"
									className="vx-clamp vx-clamp--tight text-[13px] text-text-secondary no-underline transition-colors hover:text-text-primary"
								>
									{link.label} ↗
								</a>
							</li>
						))}
					</ul>
				</div>
			</div>
		</Section>
	);
}

/** The product and its open-source core, side by side. */
function Product() {
	const t = useTranslations("about.product");
	// The product, as tiles: what it is and where its source lives.
	const tiles: { name: string; body: string; href: string; cta: string }[] = [
		{ name: "Alethia", body: t("alethia.body"), href: "/", cta: t("alethia.cta") },
		{ name: t("openSource.name"), body: t("openSource.body"), href: "/open-source", cta: t("openSource.cta") },
	];
	return (
		<Band
			eyebrow={t("eyebrow")}
			lines={[t("line1"), t("line2")]}
			visual={
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					{tiles.map((tile) => (
						<Link
							key={tile.href}
							href={tile.href}
							className="group flex flex-col rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 no-underline transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)]"
						>
							<span className="font-grotesk text-[18px] font-semibold tracking-[-0.01em] text-text-primary">
								{tile.name}
							</span>
							<span className="mt-2 text-[13px] leading-[1.6] text-text-secondary">{tile.body}</span>
							<span className="mt-6 text-[12.5px] text-text-tertiary transition-colors group-hover:text-text-primary">
								{tile.cta} →
							</span>
						</Link>
					))}
				</div>
			}
		/>
	);
}

/** What kind of company this is, then the registered company as the imprint states it. */
function Company() {
	const t = useTranslations("about.company");
	const facts = companyFacts(useLocale(), (key) => t(key));
	return (
		<Band
			eyebrow={t("eyebrow")}
			lines={[t("line1"), t("line2")]}
			visual={
				<div>
					<dl className="m-0" style={{ borderTop: "1px solid var(--border)" }}>
						{facts.map((fact) => (
							<div
								key={fact.label}
								className="grid grid-cols-1 gap-1 py-3.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-6"
								style={{ borderBottom: "1px solid var(--border)" }}
							>
								<dt className="vx-eyebrow" style={{ margin: 0 }}>
									{t(fact.label)}
								</dt>
								<dd className="m-0 text-[13.5px] leading-[1.6] text-text-primary">{fact.value}</dd>
							</div>
						))}
					</dl>
					<Link
						href="/imprint"
						className="vx-clamp vx-clamp--tight mt-6 inline-block text-[13px] text-text-secondary no-underline transition-colors hover:text-text-primary"
					>
						{t("full")}
					</Link>
				</div>
			}
		/>
	);
}

/**
 * Public company page: who builds Alethia, what the company does, and the
 * registered facts.
 *
 * `Reveal` selects `:scope > section` and skips the first, so every child below
 * renders `<section>` as its outermost element — a wrapper div here would
 * silently kill every scroll animation on the page.
 */
export default function AboutPage() {
	const t = useTranslations("about.close");
	return (
		<SiteShell>
			<Reveal>
				<Hero />
				<Model />
				<Founder />
				<Product />
				<Company />
				<PageClose line={t("line")} ctas={[{ label: t("contact"), href: "/contact" }]} />
			</Reveal>
		</SiteShell>
	);
}
