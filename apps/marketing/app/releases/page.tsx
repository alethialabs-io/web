// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { SiteShell } from "@/components/site/site-shell";
import { disp, eyebrow, mono, Wrap } from "@repo/brand/site-primitives";
import { EditorialStatement } from "@/components/landing/editorial";
import { ComponentChips, GoalBar, GoalList, Numeral } from "@/components/releases/release-parts";
import { ReleaseSubscribe } from "@/components/releases/release-subscribe";
import { localizeNextRelease, NEXT_RELEASE_PLAN } from "@/content/releases/next";
import { getReleases, releaseDate, releaseLabel, type Release } from "@/lib/releases";
import { countGoals, type NextRelease } from "@/lib/releases/goals";
import { getNextRelease } from "@/lib/releases/live-goals";

/** The page's title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("releases.meta");
	return {
		title: t("title"),
		description: NEXT_RELEASE_PLAN.published ? t("descriptionWithNext") : t("description"),
		alternates: { canonical: "/releases", types: { "application/rss+xml": "/releases/feed.xml" } },
	};
}

/** The goals of the release being worked toward, with the count of those met. */
function NextReleasePanel({ next }: { next: NextRelease }) {
	const t = useTranslations("releases");
	const locale = useLocale();
	if (!next.published) return null;
	const { met, total } = countGoals(next.goals);
	return (
		<section aria-labelledby="next-release" className="mb-16" style={{ border: "1px solid var(--text-primary)", background: "var(--surface)" }}>
			<div className="flex flex-wrap items-end justify-between gap-4 px-7 py-6 max-[640px]:px-5" style={{ borderBottom: "1px solid var(--border)" }}>
				<div className="flex flex-col gap-2">
					<p style={eyebrow}>{t("list.workingToward")}</p>
					<h2
						id="next-release"
						className="text-display-sm"
						style={{ ...disp, fontWeight: 600, letterSpacing: "var(--tracking-display)", margin: 0, color: "var(--text-primary)" }}
					>
						{releaseLabel(next.version).full}: {next.title}
					</h2>
				</div>
				<div className="flex w-full max-w-[320px] min-w-[220px] flex-col gap-2">
					<GoalBar goals={next.goals} height={8} />
					<span className="text-ui-sm text-text-secondary" style={mono}>
						{t("goals.count", { met, total })}
					</span>
					<span className="text-ui-xs text-text-tertiary" style={mono}>
						{t("goals.lastChecked", { date: releaseDate(next.checkedAt, locale) })}
					</span>
					<Link href={next.evidenceUrl} className="text-ui-sm text-text-primary underline-offset-4 hover:underline">
						{t("goals.allEvidence")}
					</Link>
				</div>
			</div>
			<GoalList goals={next.goals} evidenceUrl={next.evidenceUrl} />
		</section>
	);
}

/** One release in the list: its numeral, date, title, summary and component versions. */
function ReleaseRow({ release, latest }: { release: Release; latest: boolean }) {
	const t = useTranslations("releases.list");
	const locale = useLocale();
	const label = releaseLabel(release.version);
	return (
		<li style={{ borderBottom: "1px solid var(--border)" }}>
			<Link href={release.permalink} className="group flex flex-wrap gap-x-8 gap-y-4 py-8 no-underline">
				<span className="w-[180px] max-[640px]:w-auto">
					<Numeral version={release.version} size="clamp(64px, 9vw, 88px)" muted={!latest} />
				</span>
				<span className="flex min-w-0 flex-[1_1_420px] flex-col gap-2.5">
					<span style={eyebrow}>
						{label.full} · {releaseDate(release.date, locale)}
						{latest ? ` · ${t("latest")}` : ""}
					</span>
					<span
						className="text-display-xs text-text-primary group-hover:underline"
						style={{ ...disp, fontWeight: 600, letterSpacing: "var(--tracking-display)", textUnderlineOffset: 4 }}
					>
						{release.title}
					</span>
					<span className="max-w-[62ch] text-text-secondary">{release.summary}</span>
					<ComponentChips components={release.components} />
				</span>
			</Link>
		</li>
	);
}

/**
 * /releases: what the next release is waiting on, then every official release, newest first.
 * Served by the marketing zone; the detailed monthly log stays in News.
 */
export default async function ReleasesPage() {
	const locale = await getLocale();
	const releases = getReleases(locale);
	const [live, t] = await Promise.all([getNextRelease(), getTranslations("releases")]);
	const next = localizeNextRelease(live, locale);
	return (
		<SiteShell>
			<EditorialStatement lead={t("statement.lead")} rest={t("statement.rest")} />
			<section aria-label={t("list.label")} className="pb-24 max-[640px]:pb-14">
				<Wrap>
					<NextReleasePanel next={next} />
					<div className="flex flex-wrap items-baseline justify-between gap-3 pt-3.5 pb-2" style={{ borderTop: "1px solid var(--text-primary)" }}>
						<h2 className="text-ui-lg" style={{ ...disp, fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
							{t("list.every")}
						</h2>
						<span className="text-ui-md text-text-secondary">
							<a href="/news/changelog" className="text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">
								{t("list.changelog")}
							</a>
							{" · "}
							<a href="/releases/feed.xml" className="text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">
								{t("list.rss")}
							</a>
						</span>
					</div>
					<ol className="m-0 list-none p-0">
						{releases.map((r, i) => (
							<ReleaseRow key={r.version} release={r} latest={i === 0} />
						))}
					</ol>
					<ReleaseSubscribe style={{ marginTop: 48, maxWidth: 420 }} />
				</Wrap>
			</section>
		</SiteShell>
	);
}
