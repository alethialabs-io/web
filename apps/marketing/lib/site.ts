// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/** Canonical origin for the public marketing site (robots/sitemap absolute URLs).
 * Overridable per-deployment via NEXT_PUBLIC_SITE_URL. */
export const SITE_URL =
	process.env.NEXT_PUBLIC_SITE_URL ?? "https://alethialabs.io";

/** The public source repository: the open-source core. */
export const GITHUB_REPO_URL = "https://github.com/alethialabs-io/alethialabs";

/** The company's accounts elsewhere: the ones the footer links, with GitHub as the organization. */
export const COMPANY_PROFILES = {
	github: "https://github.com/alethialabs-io",
	linkedin: "https://www.linkedin.com/company/alethialabs/",
	youtube: "https://www.youtube.com/@thealethialabs",
	x: "https://x.com/thealethialabs",
} as const;

/** The founder's accounts, as the About page links them. */
export const FOUNDER_PROFILES = {
	linkedin: "https://www.linkedin.com/in/bborisov1/",
	github: "https://github.com/bobikenobi12",
} as const;

/** The public marketing pages, for the sitemap. Mirrors the marketing routes in
 * apps/console/marketing-zones.json (the contact form has two sub-pages).
 *
 * These two lists are maintained by hand and had drifted: /consumer-rights,
 * /ai-transparency and /legal/data-act were routable but absent here, so three
 * live pages were invisible to crawlers. /home is deliberately excluded — it is
 * the authenticated alias of / and carries `robots: { index: false }`. */
export const MARKETING_SITEMAP_PATHS = [
	"/",
	"/pricing",
	"/releases",
	"/beta",
	"/enterprise",
	"/open-source",
	"/brand",
	"/about",
	"/contact",
	"/contact/sales",
	"/security",
	"/legal",
	"/terms",
	"/imprint",
	"/privacy",
	"/privacy/requests",
	"/cookies",
	"/acceptable-use",
	"/consumer-rights",
	"/refunds",
	"/ai-transparency",
	"/legal/data-act",
	"/legal/dpa",
	"/legal/subprocessors",
	"/legal/source",
];

/**
 * The canonical path of an indexable marketing page, or undefined for any other path (a 404, a
 * confirmation page, a release post, which states its own).
 */
export function canonicalPath(path: string | null): string | undefined {
	return MARKETING_SITEMAP_PATHS.find((known) => known === path);
}
