// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The release URLs from before the SemVer re-versioning (founder ruling 2026-12-03), and where each
 * one lives now. They are permanent redirects (308) in next.config.ts. They must never be dropped:
 * the first release email went out linking /releases/0.3, and that link has to keep working.
 */
export const LEGACY_RELEASE_VERSIONS: Readonly<Record<string, string>> = {
	"0.1": "1.0.0-alpha.1",
	"0.2": "1.0.0-alpha.2",
	"0.3": "1.0.0-alpha.3",
};

/** One Next.js redirect rule. */
export interface ReleaseRedirect {
	source: string;
	destination: string;
	permanent: true;
}

/** The permanent redirects from each old /releases/<major.minor> URL to its /releases/<version>. */
export function legacyReleaseRedirects(): ReleaseRedirect[] {
	return Object.entries(LEGACY_RELEASE_VERSIONS).map(([old, version]) => ({
		source: `/releases/${old}`,
		destination: `/releases/${version}`,
		permanent: true,
	}));
}
