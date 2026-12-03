// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { compareVersions } from "./version";

/**
 * Ordering for the official releases. A release version is SemVer ("1.0.0-alpha.3"), and it is
 * compared by SemVer precedence, never as text: alpha.10 comes after alpha.9, beta.1 after every
 * alpha, and every pre-release before 1.0.0. Kept free of the velite import so it is tested
 * without a content build.
 */

/** The fields ordering reads. */
export interface Versioned {
	version: string;
}

/** A copy of `releases`, newest first. */
export function newestFirst<T extends Versioned>(releases: readonly T[]): T[] {
	return [...releases].sort((a, b) => compareVersions(b.version, a.version));
}

/** The release that came right after `version`, or undefined when `version` is the newest. */
export function newerRelease<T extends Versioned>(releases: readonly T[], version: string): T | undefined {
	return newestFirst(releases)
		.filter((r) => compareVersions(r.version, version) > 0)
		.at(-1);
}
