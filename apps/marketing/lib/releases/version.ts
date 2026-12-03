// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Release versions: SemVer 2.0.0, pre-releases toward 1.0 (founder ruling 2026-12-03).
 *
 *   1.0.0-alpha.N  "Alethia 1.0 Early Access N"    short "EA N"
 *   1.0.0-beta.N   "Alethia 1.0 Beta N"            short "Beta N"
 *   1.0.0-rc.N     "Alethia 1.0 Release Candidate N" short "RC N"
 *   1.0.0          "Alethia 1.0"                   short "1.0"
 *
 * The technical identifier of the pre-beta stage is `alpha` because SemVer orders pre-release
 * identifiers by ASCII: `ea` or `early` would sort AFTER `beta`. It is never shown; the stage is
 * displayed as "Early Access", the name the site and the legal text use (`RELEASE_STAGE`).
 *
 * Every page, the feed, the sitemap and the email format a version through {@link releaseLabel};
 * nothing else builds a display string from a version. No imports, so velite's config, the email
 * script and the tests all read it without a build.
 */

/**
 * SemVer 2.0.0, strict: the regex from semver.org, without a leading "v" and without whitespace.
 * Numeric identifiers have no leading zeros.
 */
export const SEMVER =
	/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

/** A parsed SemVer version. Build metadata is kept but never compared. */
export interface SemVer {
	major: number;
	minor: number;
	patch: number;
	/** The pre-release identifiers, `["alpha", 3]`; empty for a release. */
	prerelease: (string | number)[];
}

/** Parses a SemVer string. Throws on anything the strict regex refuses. */
export function parseSemVer(version: string): SemVer {
	const match = SEMVER.exec(version);
	if (!match) throw new Error(`"${version}" is not a SemVer version like 1.0.0-beta.1`);
	const pre = match[4];
	return {
		major: Number(match[1]),
		minor: Number(match[2]),
		patch: Number(match[3]),
		prerelease: pre ? pre.split(".").map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [],
	};
}

/** Compares two pre-release identifiers by SemVer §11.4: numbers numerically and below text, text by ASCII. */
function compareIdentifier(a: string | number, b: string | number): number {
	if (typeof a === "number" && typeof b === "number") return a - b;
	if (typeof a === "number") return -1;
	if (typeof b === "number") return 1;
	return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * SemVer precedence: negative when `a` is older than `b`, positive when newer, zero when equal.
 * A pre-release is older than its release (1.0.0-rc.1 < 1.0.0), and identifiers compare one by one
 * (alpha.10 > alpha.9, beta.1 > alpha.10). Build metadata is ignored.
 */
export function compareVersions(a: string, b: string): number {
	const x = parseSemVer(a);
	const y = parseSemVer(b);
	const core = x.major - y.major || x.minor - y.minor || x.patch - y.patch;
	if (core !== 0) return core;
	if (x.prerelease.length === 0 || y.prerelease.length === 0) return y.prerelease.length - x.prerelease.length;
	const length = Math.max(x.prerelease.length, y.prerelease.length);
	for (let i = 0; i < length; i++) {
		const p = x.prerelease[i];
		const q = y.prerelease[i];
		if (p === undefined) return -1;
		if (q === undefined) return 1;
		const order = compareIdentifier(p, q);
		if (order !== 0) return order;
	}
	return 0;
}

/** The stage a version is in, as a reader sees it. */
export type ReleaseStage = "Early Access" | "Beta" | "Release Candidate" | "Release";

/** How a version is shown. */
export interface ReleaseLabel {
	/** "Alethia 1.0 Early Access 3": titles, eyebrows, the feed, the email subject. */
	full: string;
	/** "EA 3": chips, the large numeral, compact rows. One form everywhere. */
	short: string;
	stage: ReleaseStage;
}

/** The pre-release identifiers a release may carry, with their display names and short forms. */
const STAGES: Record<string, { stage: ReleaseStage; abbr: string }> = {
	alpha: { stage: "Early Access", abbr: "EA" },
	beta: { stage: "Beta", abbr: "Beta" },
	rc: { stage: "Release Candidate", abbr: "RC" },
};

/** "1.0" for 1.0.0, "1.0.1" for 1.0.1: the version a reader names, without a zero patch. */
function lineName({ major, minor, patch }: SemVer): string {
	return patch === 0 ? `${major}.${minor}` : `${major}.${minor}.${patch}`;
}

/**
 * The parsed version when it is one an Alethia release may take: X.Y.Z, or X.Y.Z-<alpha|beta|rc>.N
 * with N ≥ 1 and no build metadata. Undefined for anything else.
 */
function releaseParts(version: string): { semver: SemVer; stage?: { stage: ReleaseStage; abbr: string; n: number } } | undefined {
	if (!SEMVER.test(version) || version.includes("+")) return undefined;
	const semver = parseSemVer(version);
	if (semver.prerelease.length === 0) return { semver };
	const [id, n] = semver.prerelease;
	const stage = typeof id === "string" ? STAGES[id] : undefined;
	if (!stage || semver.prerelease.length !== 2 || typeof n !== "number" || n < 1) return undefined;
	return { semver, stage: { ...stage, n } };
}

/** Whether `version` is one an Alethia release may take (see {@link releaseLabel}). */
export function isReleaseVersion(version: string): boolean {
	return releaseParts(version) !== undefined;
}

/**
 * The one formatter for a release version. Throws on a version a release may not take, so a typo
 * in frontmatter fails the build rather than printing "Alethia undefined".
 *
 * The short form is the stage and its number ("EA 3", "Beta 1", "RC 2"), or the version itself for
 * a release ("1.0"). The 1.0 line is implied, since it is the only line there has been; a
 * pre-release toward any other version carries it ("2.0 EA 1"), so two lines never share a label.
 */
export function releaseLabel(version: string): ReleaseLabel {
	const parts = releaseParts(version);
	if (!parts) throw new Error(`"${version}" is not a release version: X.Y.Z or X.Y.Z-alpha|beta|rc.N`);
	const line = lineName(parts.semver);
	if (!parts.stage) return { full: `Alethia ${line}`, short: line, stage: "Release" };
	const { stage, abbr, n } = parts.stage;
	const short = line === "1.0" ? `${abbr} ${n}` : `${line} ${abbr} ${n}`;
	return { full: `Alethia ${line} ${stage} ${n}`, short, stage };
}

/**
 * How much smaller than its base size a release's short form is drawn as a large numeral, so a
 * longer one ("Beta 1") takes about the width of a three-character one ("1.0"). The site's numeral
 * and the email's share it.
 */
export function numeralScale(length: number): number {
	return Math.min(1, 3.2 / Math.max(length, 1));
}
