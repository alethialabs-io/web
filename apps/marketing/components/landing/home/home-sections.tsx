// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { disp, eyebrow, mono, Wrap } from "@repo/brand/site-primitives";
import { formatDate } from "@repo/format";
import { openMarketSummary, RELEASE_STAGE } from "@repo/legal/launch";
import { paidAvailability } from "@/lib/billing/paid-availability";
import { releaseStageLine } from "@repo/plan-catalog";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { NewsCover } from "@repo/brand/cover";
import type { PostItem } from "@repo/brand/news-feeds";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ActionLink, Actions, RuleHead, Steps } from "@/components/landing/editorial";
import { ComponentChips, GoalBar, GRID_BACKDROP, InlineText, Numeral } from "@/components/releases/release-parts";
import { countGoals } from "@/lib/releases/goals";
import { dateLocaleOf, releaseDate, releaseLabel, type Release } from "@/lib/releases";
import type { Locale } from "@/i18n/locales";
import { cloudList } from "@/lib/cloud-list";
import type { NextRelease } from "@/lib/releases/goals";

/**
 * The home page, editorial: one statement, what the product is, the film, the official releases,
 * four posts. Nothing else — the header carries the actions and the footer carries the rest of the site.
 *
 * Every section here is a server component with no client JavaScript. The releases come from this
 * app's own content; the News section renders nothing when its feed is empty (News unreachable), so
 * the page degrades to statement + film + releases instead of showing an error.
 */

/** Dates are pinned to UTC so a server render and a client hydration can never disagree. */
function day(iso: string, locale: Locale): string {
	return formatDate(iso, "date", "UTC", dateLocaleOf(locale));
}

/**
 * The stage line above the statement (REL-L17 #7100, EA-4 #7326): the stage badge, the clouds the
 * catalog offers — a hidden cloud drops out by itself — and `releaseStageLine`, which names who can
 * buy once a cell is open and otherwise says only that there is no uptime SLA. The stage name is
 * `RELEASE_STAGE` and the markets are `openMarketSummary()` over `paidAvailability()`'s open cells,
 * the same cells the pricing page words, so the line changes by itself when a cell opens. No launch date and no countdown: the 2027-01-31 release is not promoted (ruling
 * 2026-11-23).
 */
function StageLine() {
	const t = useTranslations("home.stage");
	const locale = useLocale();
	return (
		<a
			href="/docs/get-started"
			className="inline-flex flex-wrap items-center gap-2 text-ui-xs text-text-tertiary no-underline transition-colors hover:text-text-secondary"
		>
			<Badge variant="outline" className="vx-badge-mono px-1.5 py-px">
				{RELEASE_STAGE}
			</Badge>
			{t("line", {
				clouds: cloudList(locale),
				stage: releaseStageLine({ stage: RELEASE_STAGE, openMarkets: openMarketSummary(paidAvailability().openCells, locale) }, locale),
			})}
			<span className="text-text-disabled">{t("getStarted")}</span>
		</a>
	);
}

/**
 * The opening statement: the stage line with the language switch beside it, then a bold lead
 * sentence and a quieter continuation.
 */
export function Statement() {
	const t = useTranslations("home.statement");
	return (
		<section className="pt-[72px] pb-12 max-[640px]:pt-12 max-[640px]:pb-8">
			<Wrap>
				<div className="mb-6 flex flex-wrap items-start justify-between gap-3">
					<StageLine />
				</div>
				<h1
					className="text-display-md"
					style={{ ...disp, margin: 0, maxWidth: "48ch", lineHeight: 1.14, letterSpacing: "var(--tracking-display)", color: "var(--text-primary)", fontWeight: 400, textWrap: "balance" }}
				>
					<span style={{ fontWeight: 600 }}>{t("lead")}</span> {t("rest")}
				</h1>
			</Wrap>
		</section>
	);
}

/**
 * What Alethia is, in three plain statements, for a reader who has ten seconds: it is software you
 * sign up for, its prices are public, and its core is open source and runs in your own cloud.
 * Then one line on the company and the three actions (sign up, pricing, docs). It names no price:
 * the pricing page reads those from the catalog and Stripe, so a figure here could drift from it.
 */
export function WhatItIs() {
	const t = useTranslations("home.product");
	const locale = useLocale();
	return (
		<section aria-label={t("heading")} className="pb-16 max-[640px]:pb-10">
			<Wrap>
				<RuleHead title={t("heading")} action={{ label: t("pricing"), href: "/pricing" }} />
				<Steps
					steps={[
						{ title: t("signup.title"), body: t("signup.body") },
						{ title: t("prices.title"), body: t("prices.body") },
						{ title: t("openCore.title"), body: t("openCore.body", { clouds: cloudList(locale) }) },
					]}
				/>
				<p className="mt-6 mb-6 max-w-[72ch] text-ui-lg text-text-secondary">
					{t("company")}{" "}
					<Link href="/about" className="text-text-primary underline-offset-4 hover:underline">
						{t("about")}
					</Link>
				</p>
				<Actions>
					{/* /signup and /docs belong to other apps behind the same edge, so they are plain
					    anchors (a full navigation), not next/link. */}
					<Button nativeButton={false} render={<a href="/signup" />}>
						{t("start")}
					</Button>
					<ActionLink link={{ label: t("seePricing"), href: "/pricing" }} variant="outline" />
					<Button variant="outline" nativeButton={false} render={<a href="/docs" />}>
						{t("docs")}
					</Button>
				</Actions>
			</Wrap>
		</section>
	);
}

/**
 * The film panel. Until the film is published it shows its poster frame, a still from the
 * code-built film, with no play control — a play button that plays nothing would be a lie.
 * Pass `src` once the film exists and the panel becomes a player.
 */
export function Film({ src }: { src?: string }) {
	const t = useTranslations("home.film");
	// The film is 16:9; the 2:1 still is a separate crop kept for when no film is passed.
	const poster = src ? "/mkt-assets/home/film-poster-16x9.jpg" : "/mkt-assets/home/film-poster.jpg";
	return (
		<section className="pb-16 max-[640px]:pb-10">
			<div className="mx-auto w-full max-w-[1320px] px-4 min-[1360px]:px-0">
				<div
					className="relative overflow-hidden"
					style={{ aspectRatio: src ? "16 / 9" : "2 / 1", border: "1px solid var(--border)", background: "var(--surface-sunken)" }}
				>
					{src ? (
						<video
							src={src}
							poster={poster}
							controls
							playsInline
							preload="metadata"
							aria-label={t("label")}
							style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
						/>
					) : (
						// A rendered still from the film, not a photograph: decorative, so it carries no alt text.
						// eslint-disable-next-line @next/next/no-img-element -- /_next/image is not routed to this app at the edge
						<img src={poster} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
					)}
				</div>
			</div>
		</section>
	);
}

/** The latest release, as the large card that opens the Releases block. */
function LatestRelease({ release }: { release: Release }) {
	const t = useTranslations("home.releases");
	const locale = useLocale();
	const label = releaseLabel(release.version);
	return (
		<article className="flex flex-wrap" style={{ border: "1px solid var(--border)", background: "var(--surface)" }}>
			<Link
				href={release.permalink}
				aria-label={t("readAria", { release: label.full })}
				className="relative block min-h-[300px] flex-[1_1_420px] overflow-hidden no-underline md:min-h-[380px]"
				style={{ ...GRID_BACKDROP, borderRight: "1px solid var(--border)" }}
			>
				<span className="absolute top-7 left-8" style={{ ...eyebrow, color: "var(--text-secondary)" }}>
					Alethia
				</span>
				<span className="absolute top-7 right-7">
					<ComponentChips components={release.components} console onSurface vertical />
				</span>
				<span className="absolute bottom-1.5 left-6">
					<Numeral version={release.version} size="clamp(140px, 20vw, 260px)" />
				</span>
			</Link>
			<div className="flex min-w-0 flex-[1_1_420px] flex-col gap-[18px] px-9 py-8 max-[640px]:px-5 max-[640px]:py-6">
				<p className="flex flex-wrap items-center gap-3" style={eyebrow}>
					<span style={{ background: "var(--ink)", color: "var(--ink-foreground)", padding: "3px 8px" }}>{t("latest")}</span>
					<span>{label.full}</span>
					<span aria-hidden="true">·</span>
					<span>{releaseDate(release.date, locale)}</span>
				</p>
				<h3
					className="text-display-sm"
					style={{ ...disp, fontWeight: 600, lineHeight: 1.08, letterSpacing: "var(--tracking-display)", margin: 0, textWrap: "balance" }}
				>
					<Link href={release.permalink} className="text-text-primary no-underline hover:underline" style={{ textUnderlineOffset: 4 }}>
						{release.title}
					</Link>
				</h3>
				<p className="m-0 max-w-[52ch] text-text-secondary" style={{ lineHeight: 1.6 }}>
					{release.summary}
				</p>
				<ol className="m-0 flex list-none flex-col gap-2.5 p-0">
					{release.highlights.map((line, i) => (
						<li key={line} className="flex gap-3 text-text-primary">
							<span className="text-ui-md text-text-tertiary" style={mono}>
								{String(i + 1).padStart(2, "0")}
							</span>
							<span>
								<InlineText value={line} />
							</span>
						</li>
					))}
				</ol>
				<div className="mt-auto pt-2">
					<ActionLink link={{ label: t("readRelease"), href: release.permalink }} />
				</div>
			</div>
		</article>
	);
}

/** The releases before the latest one, one ruled row each. */
function EarlierReleases({ releases }: { releases: Release[] }) {
	const t = useTranslations("home.releases");
	const locale = useLocale();
	return (
		<ol aria-label={t("earlier")} className="m-0 min-w-0 flex-[999_1_560px] list-none p-0" style={{ borderTop: "1px solid var(--border)" }}>
			{releases.map((r) => (
				<li key={r.version} style={{ borderBottom: "1px solid var(--border)" }}>
					<Link href={r.permalink} className="group flex flex-wrap items-baseline gap-x-6 gap-y-2 px-1 py-5 no-underline">
						<span className="w-20 text-display-xs whitespace-nowrap text-text-primary" style={{ ...disp, fontWeight: 500 }}>
							<span aria-hidden="true">{releaseLabel(r.version).short}</span>
							<span className="sr-only">{releaseLabel(r.version).full}: </span>
						</span>
						<span className="flex min-w-0 flex-[1_1_320px] flex-col gap-1">
							<span
								className="text-ui-xl text-text-primary group-hover:underline"
								style={{ ...disp, fontWeight: 600, textUnderlineOffset: 4 }}
							>
								{r.title}
							</span>
							<span className="text-ui-lg text-text-secondary">{r.summary}</span>
						</span>
						<span className="text-ui-sm text-text-tertiary uppercase" style={{ ...mono, letterSpacing: "0.08em" }}>
							{releaseDate(r.date, locale)} →
						</span>
					</Link>
				</li>
			))}
		</ol>
	);
}

/** The release being worked toward: its goals as a bar and a count, never a date. */
function WorkingToward({ next }: { next: NextRelease }) {
	const t = useTranslations("home.releases");
	const tr = useTranslations("releases.goals");
	const locale = useLocale();
	if (!next.published) return null;
	const { met, total } = countGoals(next.goals);
	return (
		<aside
			aria-labelledby="home-next-release"
			className="flex flex-[1_1_320px] flex-col gap-3.5 p-6"
			style={{ border: "1px solid var(--border)", background: "var(--surface)" }}
		>
			<p style={eyebrow}>{t("workingToward")}</p>
			<h3 id="home-next-release" className="text-display-xs" style={{ ...disp, fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
				{releaseLabel(next.version).full}: {next.title}
			</h3>
			<GoalBar goals={next.goals} height={6} />
			<p className="m-0 text-ui-md text-text-secondary">
				{t("releasedWhen", { count: tr("count", { met, total }), total })}
			</p>
			<p className="m-0 text-ui-xs text-text-tertiary" style={mono}>
				{tr("lastChecked", { date: releaseDate(next.checkedAt, locale) })}
			</p>
			<Link href="/releases" className="text-ui-lg text-text-primary underline-offset-4 hover:underline">
				{t("seeGoals")}
			</Link>
			<Link href={next.evidenceUrl} className="text-ui-md text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">
				{t("seeEvidence")}
			</Link>
		</aside>
	);
}

/**
 * The Releases block: the latest official release as a large card, the earlier ones as rows, and
 * the goals of the next one. It reads the release posts in content/releases, so it never depends
 * on GitHub being reachable; with no release published it renders nothing.
 */
export function Releases({ releases, next }: { releases: Release[]; next: NextRelease }) {
	const t = useTranslations("home.releases");
	const [latest, ...earlier] = releases;
	if (!latest) return null;
	return (
		<section aria-labelledby="home-releases" className="pb-24 max-[640px]:pb-14">
			<Wrap>
				<div className="flex flex-wrap items-baseline justify-between gap-4 pt-3.5 pb-7" style={{ borderTop: "1px solid var(--text-primary)" }}>
					<h2 id="home-releases" className="text-ui-lg" style={{ ...disp, fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
						{t("heading")}
					</h2>
					<Link href="/releases" className="text-ui-lg text-text-secondary no-underline hover:text-text-primary">
						{next.published ? t("everyWithNext") : t("every")}
					</Link>
				</div>
				<LatestRelease release={latest} />
				<div className="mt-6 flex flex-wrap gap-6">
					{earlier.length > 0 && <EarlierReleases releases={earlier} />}
					<WorkingToward next={next} />
				</div>
			</Wrap>
		</section>
	);
}

/**
 * The four newest News posts, each a generated grayscale cover (@repo/brand/cover, the same art
 * News draws for the post), a date and a title.
 */
export function FromNews({ posts }: { posts: PostItem[] }) {
	const t = useTranslations("home.news");
	const locale = useLocale();
	if (posts.length === 0) return null;
	return (
		<section className="pb-24 max-[640px]:pb-14">
			<Wrap>
				<div className="flex items-baseline justify-between" style={{ borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", padding: "12px 0", marginBottom: 20 }}>
					<h2 style={{ ...disp, fontSize: 15, fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>{t("heading")}</h2>
					<a href="/news" className="text-text-secondary hover:text-text-primary" style={{ fontSize: 13.5, textDecoration: "none" }}>
						{t("all")}
					</a>
				</div>
				<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
					{posts.map((p) => (
						<a key={p.url} href={p.url} className="group flex flex-col gap-3" style={{ textDecoration: "none", minWidth: 0 }}>
							<div className="aspect-[4/3]" style={{ border: "1px solid var(--border)", overflow: "hidden" }}>
								<NewsCover slug={p.slug} kind={p.kind} aspect="card" />
							</div>
							<span style={{ ...mono, ...eyebrow, fontSize: 10.5 }}>{day(p.date, locale)}</span>
							<span className="text-text-primary group-hover:underline" style={{ ...disp, fontSize: 17, fontWeight: 600, lineHeight: 1.25, letterSpacing: "var(--tracking-display)", textUnderlineOffset: 4 }}>
								{p.title}
							</span>
						</a>
					))}
				</div>
			</Wrap>
		</section>
	);
}
