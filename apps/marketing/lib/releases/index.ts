// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { releases as allReleases, releasesBg as allReleasesBg, type Release } from "#velite";
import { type DateLocale, formatDate } from "@repo/format";
import type { Locale } from "@/i18n/locales";
import { releaseUrl, type ReleaseComponent } from "@repo/brand/news-feeds";
import { newerRelease, newestFirst } from "./order";

export { releaseLabel, type ReleaseLabel } from "./version";

export type { Release };

/**
 * The official releases, read from the MDX posts in content/releases (built by velite; see
 * velite.config.ts). Everything that shows a release — the home page, /releases, the posts, the
 * feed, the sitemap — reads them through here, so a draft is hidden everywhere at once.
 */

const isProd = process.env.NODE_ENV === "production";

/**
 * `release` in `locale`: for Bulgarian, the words of its post under content/releases/bg/ (title,
 * summary, highlights, upgrade line, goals, body) over the English post's facts. A release with no
 * Bulgarian post stays English rather than disappearing; tests/releases.test.ts keeps that from
 * happening to a published one.
 */
export function localizedRelease(release: Release, locale: Locale): Release {
	if (locale === "en") return release;
	const bg = allReleasesBg.find((r) => r.version === release.version);
	if (!bg) return release;
	return {
		...release,
		title: bg.title,
		summary: bg.summary,
		highlights: bg.highlights,
		upgrade: bg.upgrade ?? release.upgrade,
		goals: bg.goals ?? release.goals,
		code: bg.code,
	};
}

/** Published releases (drafts hidden in production), newest first, in `locale` (English by default). */
export function getReleases(locale: Locale = "en"): Release[] {
	return newestFirst(allReleases.filter((r) => !r.draft || !isProd)).map((r) => localizedRelease(r, locale));
}

/** One published release by its version ("1.0.0-alpha.3"), or undefined. */
export function getRelease(version: string, locale: Locale = "en"): Release | undefined {
	return getReleases(locale).find((r) => r.version === version);
}

/** The release published right after `version`, if there is one. */
export function getNewerRelease(version: string, locale: Locale = "en"): Release | undefined {
	return newerRelease(getReleases(locale), version);
}

/** The `@repo/format` date language for a page language. */
export function dateLocaleOf(locale: Locale): DateLocale {
	return locale === "bg" ? "bg-BG" : "en-GB";
}

/**
 * A release's date as the site prints it: "30 Nov 2026" ("30.11.2026 г." in Bulgarian, as
 * `@repo/format` words it), pinned to UTC so server and browser agree. Also prints the day the
 * next release's goals were last checked.
 */
export function releaseDate(iso: string, locale: Locale = "en"): string {
	return formatDate(iso, "date", "UTC", dateLocaleOf(locale));
}

/** The path of a News changelog post a release covers: "/news/changelog-2026-11". */
export function changelogHref(slug: string): string {
	return `/news/${slug}`;
}

/** "November 2026" for "changelog-2026-11": the month a changelog post covers. */
export function changelogMonth(slug: string, locale: Locale = "en"): string {
	const match = /^changelog-(\d{4})-(\d{2})$/.exec(slug);
	if (!match) return slug;
	return formatDate(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1), "month", "UTC", dateLocaleOf(locale));
}

/** One component a release contains, as its chip shows it. */
export interface ComponentChip {
	component: ReleaseComponent;
	/** "CLI" or "Runner". */
	name: string;
	/** "v0.15.0". */
	version: string;
	/** The component's own release page on GitHub. */
	href: string;
}

const COMPONENT_NAMES: Record<ReleaseComponent, string> = { cli: "CLI", runner: "Runner" };

/** The CLI chip, then the runner chip, each only when the release names that version. */
export function componentChips(components: Release["components"]): ComponentChip[] {
	const chips: ComponentChip[] = [];
	for (const component of ["cli", "runner"] as const) {
		const version = components[component];
		if (!version) continue;
		chips.push({
			component,
			name: COMPONENT_NAMES[component],
			version: `v${version.replace(/^v/, "")}`,
			href: releaseUrl(component, version),
		});
	}
	return chips;
}
