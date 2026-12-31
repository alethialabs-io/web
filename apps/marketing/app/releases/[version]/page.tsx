// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { alt as cardAlt, size as cardSize } from "@repo/brand/opengraph-image";
import { JsonLd } from "@/components/seo/json-ld";
import { SiteShell } from "@/components/site/site-shell";
import { breadcrumbStructuredData } from "@/lib/seo/structured-data";
import { disp, eyebrow, mono } from "@repo/brand/site-primitives";
import { ReleaseMdx } from "@/components/releases/release-mdx";
import { GRID_BACKDROP, InlineText, Numeral } from "@/components/releases/release-parts";
import { ReleaseSubscribe } from "@/components/releases/release-subscribe";
import {
	changelogHref,
	changelogMonth,
	componentChips,
	getNewerRelease,
	getRelease,
	getReleases,
	releaseDate,
	releaseLabel,
	type Release,
} from "@/lib/releases";
import type { NextRelease } from "@/lib/releases/goals";
import { getNextRelease } from "@/lib/releases/live-goals";
import { localizeNextRelease } from "@/content/releases/next";

/**
 * Only the published releases have a page; any other version is a 404. The old major.minor URLs
 * (/releases/0.1 … /releases/0.3) are permanent redirects in next.config.ts.
 */
export const dynamicParams = false;

/** One page per published release, built at build time. */
export function generateStaticParams() {
	return getReleases().map((r) => ({ version: r.version }));
}

/** The page title is the release's full name; its summary is the description. */
export async function generateMetadata(props: { params: Promise<{ version: string }> }): Promise<Metadata> {
	const { version } = await props.params;
	const release = getRelease(version, await getLocale());
	if (!release) return {};
	return {
		title: `${releaseLabel(release.version).full}: ${release.title}`,
		description: release.summary,
		// A page's `openGraph` replaces the layout's whole block, the shared card image included.
		openGraph: {
			type: "article",
			publishedTime: release.date,
			url: release.permalink,
			siteName: "Alethia",
			images: [{ url: "/opengraph-image", ...cardSize, alt: cardAlt }],
		},
		alternates: { canonical: release.permalink, types: { "application/rss+xml": "/releases/feed.xml" } },
	};
}

/** The header band: back link, the meta line, the title and summary, and the numeral. */
function PostHeader({ release }: { release: Release }) {
	const t = useTranslations("releases.post");
	const locale = useLocale();
	const label = releaseLabel(release.version);
	return (
		<header style={{ ...GRID_BACKDROP, borderBottom: "1px solid var(--border)" }}>
			<div className="vx-wrap flex flex-wrap items-end gap-10 pt-14 max-[640px]:pt-10">
				<div className="flex min-w-0 flex-[2_1_560px] flex-col gap-5 pb-12 max-[640px]:pb-8">
					<Link href="/releases" className="text-ui-lg text-text-secondary no-underline hover:text-text-primary">
						{t("allReleases")}
					</Link>
					<p className="flex flex-wrap gap-3" style={{ ...eyebrow, color: "var(--text-secondary)" }}>
						<span>{label.full}</span>
						<span aria-hidden="true">·</span>
						<time dateTime={release.date}>{releaseDate(release.date, locale)}</time>
						{release.goals && (
							<>
								<span aria-hidden="true">·</span>
								<span>{t("goalsMet", { total: release.goals.length })}</span>
							</>
						)}
					</p>
					<h1
						className="text-display-lg text-text-primary"
						style={{ ...disp, fontWeight: 600, lineHeight: 1, letterSpacing: "-0.035em", margin: 0, maxWidth: "18ch", textWrap: "balance" }}
					>
						<span className="sr-only">{label.full}: </span>
						{release.title}
					</h1>
					<p className="m-0 max-w-[56ch] text-ui-xl text-text-secondary" style={{ lineHeight: 1.55 }}>
						{release.summary}
					</p>
				</div>
				<div className="flex flex-[1_1_260px] justify-end overflow-hidden max-[640px]:hidden">
					<Numeral version={release.version} size="clamp(140px, 17vw, 240px)" />
				</div>
			</div>
		</header>
	);
}

/** One cell of the "In this release" strip. */
function StripCell({ label, value, note, href, first }: { label: string; value: string; note: string; href?: string; first?: boolean }) {
	const body = (
		<>
			<span className="text-ui-xs text-text-tertiary uppercase" style={{ ...mono, letterSpacing: "0.12em" }}>
				{label}
			</span>
			<span className="text-ui-xl text-text-primary" style={{ ...disp, fontWeight: 600 }}>
				{value}
			</span>
			<span className="text-ui-md text-text-secondary">{note}</span>
		</>
	);
	const cls = "flex min-w-0 flex-[1_1_160px] flex-col gap-1 px-5 py-[18px] no-underline";
	const style = first ? undefined : { borderLeft: "1px solid var(--border)" };
	return href ? (
		<a href={href} target="_blank" rel="noreferrer" className={`${cls} hover:bg-surface-sunken`} style={style}>
			{body}
		</a>
	) : (
		<div className={cls} style={style}>
			{body}
		</div>
	);
}

/** What the release contains: the hosted console, then the CLI and runner versions, and how to upgrade. */
function InThisRelease({ release }: { release: Release }) {
	const t = useTranslations("releases.post");
	return (
		<section aria-labelledby="in-this-release" className="mb-12" style={{ border: "1px solid var(--border)", background: "var(--surface)" }}>
			<h2
				id="in-this-release"
				className="m-0 px-5 py-3.5 text-ui-xs font-medium text-text-tertiary uppercase"
				style={{ ...mono, letterSpacing: "0.14em", borderBottom: "1px solid var(--border)" }}
			>
				{t("inThisRelease")}
			</h2>
			<div className="flex flex-wrap">
				<StripCell first label={t("console")} value={t("hosted")} note={t("liveForEveryone")} />
				{componentChips(release.components).map((c) => (
					<StripCell key={c.component} label={c.name} value={c.version} note={t("whatChanged")} href={c.href} />
				))}
			</div>
			{release.upgrade && (
				<p className="m-0 px-5 py-3 text-ui-md text-text-secondary" style={{ borderTop: "1px solid var(--border)", background: "var(--surface-sunken)", lineHeight: 1.5 }}>
					<span className="font-semibold text-text-primary">{t("upgrade")}</span> <InlineText value={release.upgrade} />
				</p>
			)}
		</section>
	);
}

/** The pointer to the News changelog posts this release rolls up. */
function FullList({ covers }: { covers: string[] }) {
	const t = useTranslations("releases.post");
	const locale = useLocale();
	return (
		<>
			<h2
				className="mt-12 mb-3 text-display-xs text-text-primary"
				style={{ ...disp, fontWeight: 600, letterSpacing: "var(--tracking-display)", lineHeight: 1.2 }}
			>
				{t("fullList")}
			</h2>
			<p className="mt-0 mb-10 text-text-secondary">
				{t("fullListLead")}{" "}
				{covers.map((slug, i) => (
					<span key={slug}>
						{i > 0 && (i === covers.length - 1 ? t("and") : ", ")}
						<a href={changelogHref(slug)} className="text-text-primary underline underline-offset-4 hover:no-underline">
							{t("changelog", { month: changelogMonth(slug, locale) })}
						</a>
					</span>
				))}
				.
			</p>
		</>
	);
}

/** The foot of the post: the newer release when there is one, otherwise the release being worked toward. */
function Next({ release, next }: { release: Release; next: NextRelease }) {
	const t = useTranslations("releases.post");
	const locale = useLocale();
	const newer = getNewerRelease(release.version, locale);
	// The latest release points at the next one only once its goals are published.
	if (!newer && !next.published) return null;
	return (
		<section aria-labelledby="next" className="pt-6" style={{ borderTop: "1px solid var(--text-primary)" }}>
			{newer ? (
				<>
					<h2 id="next" className="m-0 mb-2 text-display-xs text-text-primary" style={{ ...disp, fontWeight: 600 }}>
						{t("nextNewer", { release: releaseLabel(newer.version).full, title: newer.title })}
					</h2>
					<p className="m-0 text-ui-lg text-text-secondary">
						{newer.summary}{" "}
						<Link href={newer.permalink} className="text-text-primary underline-offset-4 hover:underline">
							{t("readNewer", { release: releaseLabel(newer.version).full })}
						</Link>
					</p>
				</>
			) : (
				<>
					<h2 id="next" className="m-0 mb-2 text-display-xs text-text-primary" style={{ ...disp, fontWeight: 600 }}>
						{t("nextNewer", { release: releaseLabel(next.version).full, title: next.title })}
					</h2>
					<p className="m-0 text-ui-lg text-text-secondary">
						{t("shipsWhen", { total: next.goals.length })}{" "}
						<Link href="/releases" className="text-text-primary underline-offset-4 hover:underline">
							{t("seeGoals")}
						</Link>
					</p>
				</>
			)}
		</section>
	);
}

/** The goals a release was declared against. Only a release planned against goals has them. */
function ReleaseGoals({ release }: { release: Release }) {
	const t = useTranslations("releases.post");
	if (!release.goals) return null;
	return (
		<div className="flex flex-col gap-3 p-5" style={{ border: "1px solid var(--border)", background: "var(--surface)" }}>
			<p style={eyebrow}>{t("goalsFor", { release: releaseLabel(release.version).short })}</p>
			<ul className="m-0 flex list-none flex-col gap-2 p-0 text-ui-lg text-text-primary">
				{release.goals.map((g) => (
					<li key={g}>
						<span aria-hidden="true">✓ </span>
						{g}
					</li>
				))}
			</ul>
		</div>
	);
}

/**
 * One release post: the header band, the "In this release" strip, the post body, the link to the
 * monthly changelog it covers and what comes next. The sidebar holds the release's goals when it
 * has them, then the box that subscribes a reader to the next release by email.
 */
export default async function ReleasePage(props: { params: Promise<{ version: string }> }) {
	const { version } = await props.params;
	const locale = await getLocale();
	const release = getRelease(version, locale);
	if (!release) notFound();
	const [next, t] = await Promise.all([getNextRelease(), getTranslations("releases.post")]);
	return (
		<SiteShell>
			<JsonLd
				data={breadcrumbStructuredData([
					{ name: "Alethia", path: "/" },
					{ name: "Releases", path: "/releases" },
					{ name: releaseLabel(release.version).full, path: release.permalink },
				])}
			/>
			<PostHeader release={release} />
			<div className="vx-wrap flex flex-wrap gap-16 max-[640px]:gap-0">
				<article className="min-w-0 flex-[999_1_620px] pt-12 pb-24 text-ui-xl text-text-secondary max-[640px]:pb-14" style={{ lineHeight: 1.7 }}>
					<InThisRelease release={release} />
					<ReleaseMdx code={release.code} />
					<FullList covers={release.covers} />
					<Next release={release} next={localizeNextRelease(next, locale)} />
				</article>
				<aside aria-label={t("about", { release: releaseLabel(release.version).full })} className="flex flex-[1_1_260px] flex-col gap-6 self-start py-12">
					<ReleaseGoals release={release} />
					<ReleaseSubscribe />
				</aside>
			</div>
		</SiteShell>
	);
}
