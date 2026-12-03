// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Ordering for the official releases. A release number is "major.minor", and it is compared as
 * two integers, never as text or as a decimal: 0.10 comes after 0.9, and 1.0 after 0.12.
 * Kept free of the velite import so it is tested without a content build.
 */

/** The fields ordering reads. */
export interface Numbered {
	number: string;
}

/** Splits "0.3" into [0, 3]. Throws on anything that is not "major.minor". */
export function parseReleaseNumber(number: string): [number, number] {
	const match = /^(\d+)\.(\d+)$/.exec(number);
	if (!match) throw new Error(`release number "${number}" is not major.minor`);
	return [Number(match[1]), Number(match[2])];
}

/** Negative when `a` is older than `b`, positive when newer, zero when they are the same release. */
export function compareReleaseNumbers(a: string, b: string): number {
	const [aMajor, aMinor] = parseReleaseNumber(a);
	const [bMajor, bMinor] = parseReleaseNumber(b);
	return aMajor - bMajor || aMinor - bMinor;
}

/** A copy of `releases`, newest first. */
export function newestFirst<T extends Numbered>(releases: readonly T[]): T[] {
	return [...releases].sort((a, b) => compareReleaseNumbers(b.number, a.number));
}

/** The release that came right after `number`, or undefined when `number` is the newest. */
export function newerRelease<T extends Numbered>(releases: readonly T[], number: string): T | undefined {
	return newestFirst(releases)
		.filter((r) => compareReleaseNumbers(r.number, number) > 0)
		.at(-1);
}
