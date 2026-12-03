// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// From a release post's frontmatter to the email SES is given: the subject and the rendered HTML and
// text. Pure apart from the render, so the send script and the tests share it.

import { render } from "@react-email/components";
import { createElement } from "react";
import { ReleaseAnnouncementEmail, type ReleaseAnnouncementEmailProps } from "../../emails/release-announcement";
import type { ReleaseFrontmatter } from "./content";

/** The public site, where the release posts are. */
export const RELEASES_SITE_URL = "https://alethialabs.io";

/** At most this many highlights go into the email; the post has the rest. */
export const EMAIL_HIGHLIGHTS = 3;

/** The subject line: `Alethia 0.3 — Deletes that cannot catch you out`. */
export function releaseEmailSubject(release: Pick<ReleaseFrontmatter, "number" | "title">): string {
	return `Alethia ${release.number} — ${release.title.replace(/\s+/g, " ").trim()}`;
}

/**
 * The git tag that records a release as emailed: `release-email/0.3`. The send workflow creates it in
 * this repository BEFORE the first message goes out, and a tag that already exists refuses the run, so
 * no release reaches the list twice. It must never change for a release that has been sent.
 */
export function releaseEmailTag(number: string): string {
	return `release-email/${number.trim()}`;
}

/** The release after `number`: `0.3` → `0.4`, `0.9` → `0.10`. */
export function nextReleaseNumber(number: string): string {
	const [major, minor] = number.trim().split(".");
	return `${major ?? "0"}.${Number(minor ?? "0") + 1}`;
}

/** The release post's URL: `https://alethialabs.io/releases/0.3`. */
export function releasePostUrl(number: string, siteUrl = RELEASES_SITE_URL): string {
	return `${siteUrl.replace(/\/+$/, "")}/releases/${encodeURIComponent(number.trim())}`;
}

/** The template's props for a release. */
export function releaseEmailProps(release: ReleaseFrontmatter, siteUrl = RELEASES_SITE_URL): ReleaseAnnouncementEmailProps {
	const site = siteUrl.replace(/\/+$/, "");
	return {
		number: release.number,
		title: release.title,
		summary: release.summary,
		highlights: release.highlights.slice(0, EMAIL_HIGHLIGHTS),
		postUrl: releasePostUrl(release.number, site),
		nextNumber: nextReleaseNumber(release.number),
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
export async function renderReleaseEmail(release: ReleaseFrontmatter, siteUrl = RELEASES_SITE_URL): Promise<RenderedReleaseEmail> {
	const element = createElement(ReleaseAnnouncementEmail, releaseEmailProps(release, siteUrl));
	const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
	return { name: `release-email-${release.number}`, subject: releaseEmailSubject(release), html, text };
}
