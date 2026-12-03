// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// From a release post's frontmatter to the email SES is given: the subject and the rendered HTML and
// text. Pure apart from the render, so the send script and the tests share it.

import { render } from "@react-email/components";
import { createElement } from "react";
import { ReleaseAnnouncementEmail, type ReleaseAnnouncementEmailProps } from "../../emails/release-announcement";
import type { ReleaseFrontmatter } from "./content";
import { compareVersions, releaseLabel } from "./version";

/** The public site, where the release posts are. */
export const RELEASES_SITE_URL = "https://alethialabs.io";

/** At most this many highlights go into the email; the post has the rest. */
export const EMAIL_HIGHLIGHTS = 3;

/** The subject line: `Alethia 1.0 Beta 1 — the public beta`. */
export function releaseEmailSubject(release: Pick<ReleaseFrontmatter, "version" | "title">): string {
	return `${releaseLabel(release.version).full} — ${release.title.replace(/\s+/g, " ").trim()}`;
}

/**
 * The git tag that records a release as emailed: `release-email/1.0.0-beta.1`. The send workflow
 * creates it in this repository BEFORE the first message goes out, and a tag that already exists
 * refuses the run, so no release reaches the list twice. It must never change for a release that has
 * been sent. (Early Access 3 went out as `release-email/0.3`; `release-email/1.0.0-alpha.3` was
 * created as its alias, so it cannot be sent again under the new version.)
 */
export function releaseEmailTag(version: string): string {
	return `release-email/${version.trim()}`;
}

/** The release post's URL: `https://alethialabs.io/releases/1.0.0-beta.1`. */
export function releasePostUrl(version: string, siteUrl = RELEASES_SITE_URL): string {
	return `${siteUrl.replace(/\/+$/, "")}/releases/${encodeURIComponent(version.trim())}`;
}

/**
 * The full label of the release being worked toward, for the "Next is …" line, when it is newer than
 * the release being emailed. Undefined otherwise: an email never names, as next, a release that is
 * this one or older, so a send before content/releases/next.ts moves on says nothing rather than something wrong.
 */
export function nextReleaseLabel(version: string, nextVersion: string | undefined): string | undefined {
	if (!nextVersion || compareVersions(nextVersion, version) <= 0) return undefined;
	return releaseLabel(nextVersion).full;
}

/** The template's props for a release. `nextVersion` is the release being worked toward, if known. */
export function releaseEmailProps(
	release: ReleaseFrontmatter,
	siteUrl = RELEASES_SITE_URL,
	nextVersion?: string,
): ReleaseAnnouncementEmailProps {
	const site = siteUrl.replace(/\/+$/, "");
	const label = releaseLabel(release.version);
	return {
		label: label.full,
		short: label.short,
		title: release.title,
		summary: release.summary,
		highlights: release.highlights.slice(0, EMAIL_HIGHLIGHTS),
		postUrl: releasePostUrl(release.version, site),
		nextLabel: nextReleaseLabel(release.version, nextVersion),
		followUrl: `${site}/releases`,
		privacyUrl: `${site}/privacy`,
	};
}

/** What SES is given for one release. `name` is a file-safe label for the rendered artifact. */
export interface RenderedReleaseEmail {
	name: string;
	subject: string;
	html: string;
	text: string;
}

/** Renders the release email for `release`, as HTML and as plain text. */
export async function renderReleaseEmail(
	release: ReleaseFrontmatter,
	siteUrl = RELEASES_SITE_URL,
	nextVersion?: string,
): Promise<RenderedReleaseEmail> {
	const element = createElement(ReleaseAnnouncementEmail, releaseEmailProps(release, siteUrl, nextVersion));
	const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
	return { name: `release-email-${release.version}`, subject: releaseEmailSubject(release), html, text };
}
