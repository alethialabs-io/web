// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { releases as allReleases, type Release } from "#velite";
import { formatDate } from "@repo/format";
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

/** Published releases (drafts hidden in production), newest first. */
export function getReleases(): Release[] {
	return newestFirst(allReleases.filter((r) => !r.draft || !isProd));
}

/** One published release by its version ("1.0.0-alpha.3"), or undefined. */
export function getRelease(version: string): Release | undefined {
	return getReleases().find((r) => r.version === version);
}

/** The release published right after `version`, if there is one. */
export function getNewerRelease(version: string): Release | undefined {
	return newerRelease(getReleases(), version);
}

/**
 * A release's date as the site prints it: "30 Nov 2026", pinned to UTC so server and browser agree.
 * Also prints the day the next release's goals were last checked.
 */
export function releaseDate(iso: string): string {
	return formatDate(iso, "date", "UTC");
}

/** The path of a News changelog post a release covers: "/news/changelog-2026-11". */
export function changelogHref(slug: string): string {
	return `/news/${slug}`;
}

/** "November 2026" for "changelog-2026-11": the month a changelog post covers. */
export function changelogMonth(slug: string): string {
	const match = /^changelog-(\d{4})-(\d{2})$/.exec(slug);
	if (!match) return slug;
	return formatDate(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1), "month", "UTC");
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
