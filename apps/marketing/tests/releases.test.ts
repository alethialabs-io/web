// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FALLBACK_BETA_GOALS, localizeNextRelease, nextReleaseFrom } from "../content/releases/next";
import { BETA_GOAL_COPY, BETA_GOAL_COPY_BG } from "../content/releases/beta-goals-copy";
import betaGoalsJson from "../content/releases/beta-goals.json";
import { releasesBg } from "#velite";
import { changelogHref, changelogMonth, componentChips, getNewerRelease, getRelease, getReleases, releaseDate } from "../lib/releases";
import { BETA_IDS, parseBetaPredicates, readBetaGoalsFile } from "../lib/releases/beta-goals";
import { releasesRss } from "../lib/releases/feed";
import { BETA_GOALS_REVALIDATE_SECONDS, getBetaGoals, getNextRelease } from "../lib/releases/live-goals";
import { countGoals, goalCountLabel, GOAL_STATE_LABELS, type GoalState } from "../lib/releases/goals";
import { LEGACY_RELEASE_VERSIONS, legacyReleaseRedirects } from "../lib/releases/legacy";
import { newerRelease, newestFirst } from "../lib/releases/order";
import { inlineRuns, plainText } from "../lib/releases/text";
import { compareVersions, isReleaseVersion, numeralScale, parseSemVer, releaseLabel } from "../lib/releases/version";

/** The next release as it renders when the live read fails: from the committed snapshot. */
const NEXT_RELEASE = nextReleaseFrom(FALLBACK_BETA_GOALS);

describe("release versions", () => {
	it("parse as strict SemVer and nothing else", () => {
		expect(parseSemVer("1.0.0-alpha.3")).toEqual({ major: 1, minor: 0, patch: 0, prerelease: ["alpha", 3] });
		expect(parseSemVer("1.0.0")).toEqual({ major: 1, minor: 0, patch: 0, prerelease: [] });
		for (const bad of ["0.3", "1.0", "v1.0.0", " 1.0.0", "01.0.0", "1.0.0-", "1.0.0-alpha..1", "1.0.0-01"]) {
			expect(() => parseSemVer(bad), bad).toThrow();
		}
	});

	it("order by SemVer precedence: alpha.10 after alpha.9, every pre-release before 1.0.0", () => {
		const shuffled = ["1.0.0", "1.0.0-alpha.10", "1.0.0-rc.1", "1.0.0-alpha.9", "1.0.0-beta.1", "1.0.0-alpha.1", "1.0.0-beta.10", "1.0.0-beta.2", "0.9.0", "1.0.1"];
		expect([...shuffled].sort(compareVersions)).toEqual([
			"0.9.0",
			"1.0.0-alpha.1",
			"1.0.0-alpha.9",
			"1.0.0-alpha.10",
			"1.0.0-beta.1",
			"1.0.0-beta.2",
			"1.0.0-beta.10",
			"1.0.0-rc.1",
			"1.0.0",
			"1.0.1",
		]);
		expect(compareVersions("1.0.0-alpha.3", "1.0.0-alpha.3")).toBe(0);
		// SemVer §11.4: a shorter identifier list is older, numbers sort before text, build metadata is ignored.
		expect(compareVersions("1.0.0-alpha", "1.0.0-alpha.1")).toBeLessThan(0);
		expect(compareVersions("1.0.0-alpha.1", "1.0.0-alpha.beta")).toBeLessThan(0);
		expect(compareVersions("1.0.0+build.1", "1.0.0+build.2")).toBe(0);
	});

	it("accept only the shapes a release takes", () => {
		for (const ok of ["1.0.0-alpha.1", "1.0.0-beta.12", "1.0.0-rc.1", "1.0.0", "1.0.1", "2.0.0-alpha.1"]) expect(isReleaseVersion(ok), ok).toBe(true);
		for (const bad of ["0.3", "1.0.0-ea.1", "1.0.0-alpha", "1.0.0-alpha.0", "1.0.0-alpha.1.2", "1.0.0+sha", "1.0.0-beta.x"]) {
			expect(isReleaseVersion(bad), bad).toBe(false);
		}
	});

	it("order newest first without changing the input", () => {
		const input = [{ version: "1.0.0-alpha.9" }, { version: "1.0.0-alpha.10" }, { version: "1.0.0-alpha.1" }];
		expect(newestFirst(input).map((r) => r.version)).toEqual(["1.0.0-alpha.10", "1.0.0-alpha.9", "1.0.0-alpha.1"]);
		expect(input.map((r) => r.version)).toEqual(["1.0.0-alpha.9", "1.0.0-alpha.10", "1.0.0-alpha.1"]);
	});

	it("find the release right after a given one, and none after the newest", () => {
		const list = [{ version: "1.0.0-alpha.1" }, { version: "1.0.0-beta.1" }, { version: "1.0.0-alpha.2" }];
		expect(newerRelease(list, "1.0.0-alpha.1")?.version).toBe("1.0.0-alpha.2");
		expect(newerRelease(list, "1.0.0-alpha.2")?.version).toBe("1.0.0-beta.1");
		expect(newerRelease(list, "1.0.0-beta.1")).toBeUndefined();
	});
});

describe("release labels", () => {
	it("show alpha as Early Access, in one full and one short form", () => {
		expect(releaseLabel("1.0.0-alpha.3")).toEqual({ full: "Alethia 1.0 Early Access 3", short: "EA 3", stage: "Early Access" });
		expect(releaseLabel("1.0.0-beta.1")).toEqual({ full: "Alethia 1.0 Beta 1", short: "Beta 1", stage: "Beta" });
		expect(releaseLabel("1.0.0-beta.12")).toEqual({ full: "Alethia 1.0 Beta 12", short: "Beta 12", stage: "Beta" });
		expect(releaseLabel("1.0.0-rc.2")).toEqual({ full: "Alethia 1.0 Release Candidate 2", short: "RC 2", stage: "Release Candidate" });
		expect(releaseLabel("1.0.0")).toEqual({ full: "Alethia 1.0", short: "1.0", stage: "Release" });
		expect(releaseLabel("1.0.1")).toEqual({ full: "Alethia 1.0.1", short: "1.0.1", stage: "Release" });
	});

	it("carry the line in the short form for any line but 1.0, so two lines never share a label", () => {
		expect(releaseLabel("2.0.0-alpha.1").short).toBe("2.0 EA 1");
	});

	it("refuse a version a release may not take", () => {
		expect(() => releaseLabel("0.3")).toThrow(/not a release version/);
		expect(() => releaseLabel("1.0.0-ea.1")).toThrow(/not a release version/);
	});

	it("draw a longer short form smaller, never larger", () => {
		expect(numeralScale(3)).toBe(1);
		expect(numeralScale("Beta 1".length)).toBeLessThan(numeralScale("EA 3".length));
		expect(numeralScale(0)).toBe(1);
	});
});

describe("goal counting", () => {
	const goal = (state: GoalState) => ({ state });

	it("counts only goals that are met; not measured is not met", () => {
		expect(countGoals([goal("met"), goal("not-met"), goal("not-measured"), goal("met")])).toEqual({ met: 2, total: 4 });
		expect(countGoals([])).toEqual({ met: 0, total: 0 });
		expect(GOAL_STATE_LABELS["not-measured"]).toBe(GOAL_STATE_LABELS["not-met"]);
	});

	it("labels the count in words", () => {
		expect(goalCountLabel({ met: 2, total: 9 })).toBe("2 of 9 goals met");
		expect(goalCountLabel({ met: 0, total: 1 })).toBe("0 of 1 goal met");
	});
});

/** A beta section shaped as the public repo's PROGRAMME.md writes it, with the per-cloud table after it. */
const PROGRAMME = `# Programme

## Something before

| # | predicate | state |
|---|---|:---:|
| B1 | not this table | ❌ not met |

## Beta predicates — B1 to B9

**2 of 9 beta predicates are met.** 5 not met · 2 not measured. Evaluated on this tree at the snapshot instant **2026-12-03T10:43:10Z**, over the 4 scored clouds.

| # | predicate | state |
|---|---|:---:|
| B1 | Exactly four clouds are offered | ✅ met |
| B2 | Golden path observed on production | ❌ not met |
| B3 | Same path from the CLI and through an outside agent | ❌ not met |
| B4 | A full-bar real-apply proof | ❌ not met |
| B5 | Paid plans are open, with live evidence | ❌ not met |
| B6 | Legal set published at sealed versions, including beta terms | ? not measured |
| B7 | Operations: backup, restore drill, public hosts | ✅ met |
| B8 | Editions meet their own predicates | ❌ not met |
| B9 | Nothing left standing; nightly green | ? not measured |

| cloud | B2 | B3 | B4 | B9 |
|---|:---:|:---:|:---:|:---:|
| **aws** | ✅ met | ❌ not met | ❌ not met | ? not measured |

## After
`;

describe("the beta predicates", () => {
	it("are read from the beta section's table and snapshot line only", () => {
		const { snapshotAt, goals } = parseBetaPredicates(PROGRAMME);
		expect(snapshotAt).toBe("2026-12-03T10:43:10Z");
		expect(goals).toEqual([
			{ id: "B1", state: "met" },
			{ id: "B2", state: "not-met" },
			{ id: "B3", state: "not-met" },
			{ id: "B4", state: "not-met" },
			{ id: "B5", state: "not-met" },
			{ id: "B6", state: "not-measured" },
			{ id: "B7", state: "met" },
			{ id: "B8", state: "not-met" },
			{ id: "B9", state: "not-measured" },
		]);
	});

	it("refuse anything unexpected instead of guessing", () => {
		expect(() => parseBetaPredicates(PROGRAMME.replace("## Beta predicates — B1 to B9", "## Beta"))).toThrow(/section/);
		expect(() => parseBetaPredicates(PROGRAMME.replace(/Evaluated on this tree[^*]*\*\*[^*]*\*\*/, "Evaluated."))).toThrow(/snapshot/);
		expect(() => parseBetaPredicates(PROGRAMME.replace("**2026-12-03T10:43:10Z**", "**2026-13-03T10:43:10Z**"))).toThrow(/real UTC instant/);
		expect(() => parseBetaPredicates(PROGRAMME.replace(/\| B9 \|[^\n]*\n/, ""))).toThrow(/9 predicate rows, found 8/);
		expect(() => parseBetaPredicates(PROGRAMME.replace("| B4 |", "| B10 |"))).toThrow(/expected B4/);
		expect(() => parseBetaPredicates(PROGRAMME.replace("| B7 | Operations: backup, restore drill, public hosts | ✅ met |", "| B7 | Operations | 🟡 partly |"))).toThrow(/B7: state/);
		expect(() => parseBetaPredicates(PROGRAMME.replace("| # | predicate | state |\n|---|---|:---:|\n| B1 | Exactly", "| # | predicate |\n|---|---|\n| B1 | Exactly"))).toThrow(/table/);
	});

	it("the committed beta-goals.json is valid, B1..B9 in order", () => {
		const file = readBetaGoalsFile(betaGoalsJson);
		expect(file.goals.map((g) => g.id)).toEqual([...BETA_IDS]);
		expect(() => readBetaGoalsFile({ ...file, goals: file.goals.slice(1) })).toThrow(/goals/);
		expect(() => readBetaGoalsFile({ ...file, snapshotAt: "yesterday" })).toThrow(/snapshotAt/);
		expect(() => readBetaGoalsFile({ ...file, goals: file.goals.map((g) => ({ ...g, state: "in-progress" })) })).toThrow(/unknown state/);
	});

	it("each have plain-English copy, which is not the predicate text", () => {
		for (const id of BETA_IDS) {
			expect(BETA_GOAL_COPY[id].title.length, id).toBeGreaterThan(0);
			expect(BETA_GOAL_COPY[id].detail.length, id).toBeGreaterThan(0);
		}
		expect(BETA_GOAL_COPY.B1.title).toBe("Four clouds");
	});
});

describe("the live read of the beta goals", () => {
	/** A fetch that answers every request with `body` and `status`. */
	const answering = (body: string, status = 200) => vi.fn<typeof fetch>(async () => new Response(body, { status }));
	const LIVE = PROGRAMME.replace("2026-12-03T10:43:10Z", "2026-12-04T08:00:00Z").replace(
		"| B2 | Golden path observed on production | ❌ not met |",
		"| B2 | Golden path observed on production | ✅ met |",
	);

	it("parses main's PROGRAMME.md, fetched with an hour's revalidation", async () => {
		const fetchStub = answering(LIVE);
		const goals = await getBetaGoals(fetchStub);
		expect(goals.snapshotAt).toBe("2026-12-04T08:00:00Z");
		expect(goals.goals.find((g) => g.id === "B2")?.state).toBe("met");
		expect(goals.source).toBe("https://raw.githubusercontent.com/alethialabs-io/alethialabs/main/PROGRAMME.md");
		const [url, init] = fetchStub.mock.calls[0] ?? [];
		expect(String(url)).toBe(goals.source);
		expect(init?.next).toEqual({ revalidate: BETA_GOALS_REVALIDATE_SECONDS });
		expect(BETA_GOALS_REVALIDATE_SECONDS).toBe(3600);
		const next = await getNextRelease(answering(LIVE));
		expect(next.checkedAt).toBe("2026-12-04T08:00:00Z");
		expect(countGoals(next.goals)).toEqual({ met: 3, total: 9 });
	});

	it("falls back to the committed snapshot when the fetch fails or answers non-2xx", async () => {
		const throwing = vi.fn<typeof fetch>(async () => {
			throw new TypeError("fetch failed");
		});
		expect(await getBetaGoals(throwing)).toEqual(FALLBACK_BETA_GOALS);
		expect(await getBetaGoals(answering("Not Found", 404))).toEqual(FALLBACK_BETA_GOALS);
		expect(await getBetaGoals(answering(LIVE, 500))).toEqual(FALLBACK_BETA_GOALS);
	});

	it("falls back WHOLE when the live file is malformed: no partial table, no mix", async () => {
		const missingRow = LIVE.replace(/\| B9 \|[^\n]*\n/, "");
		const unknownState = LIVE.replace("| B7 | Operations: backup, restore drill, public hosts | ✅ met |", "| B7 | Operations | 🟡 partly |");
		for (const body of [missingRow, unknownState, "", "<html>rate limited</html>"]) {
			const goals = await getBetaGoals(answering(body));
			expect(goals).toEqual(FALLBACK_BETA_GOALS);
			// Nothing from the malformed file leaks through: not its snapshot, not its B2.
			expect(goals.snapshotAt).not.toBe("2026-12-04T08:00:00Z");
		}
		expect(await getNextRelease(answering(missingRow))).toEqual(NEXT_RELEASE);
	});
});

describe("the next release", () => {
	it("is Alethia 1.0 Beta 1, published, with B1–B9 as its goals and their states from the JSON", () => {
		expect(NEXT_RELEASE.version).toBe("1.0.0-beta.1");
		expect(releaseLabel(NEXT_RELEASE.version).full).toBe("Alethia 1.0 Beta 1");
		expect(NEXT_RELEASE.title).toBe("the public beta");
		expect(NEXT_RELEASE.published).toBe(true);
		const file = readBetaGoalsFile(betaGoalsJson);
		expect(NEXT_RELEASE.goals.map((g) => [g.id, g.state])).toEqual(file.goals.map((g) => [g.id, g.state]));
		expect(NEXT_RELEASE.goals.map((g) => g.title)).toEqual(BETA_IDS.map((id) => BETA_GOAL_COPY[id].title));
		expect(NEXT_RELEASE.checkedAt).toBe(file.snapshotAt);
		expect(NEXT_RELEASE.evidenceUrl).toMatch(/^https:\/\/github\.com\/alethialabs-io\/alethialabs\/blob\/main\/PROGRAMME\.md#beta-predicates/);
	});

	it("names no date: a check date is not a launch date", () => {
		expect(JSON.stringify({ ...NEXT_RELEASE, checkedAt: "" })).not.toMatch(/\b20\d\d\b|January|December/);
	});
});

describe("the old release URLs", () => {
	it("redirect permanently to their SemVer versions", () => {
		expect(LEGACY_RELEASE_VERSIONS).toEqual({ "0.1": "1.0.0-alpha.1", "0.2": "1.0.0-alpha.2", "0.3": "1.0.0-alpha.3" });
		expect(legacyReleaseRedirects()).toContainEqual({ source: "/releases/0.3", destination: "/releases/1.0.0-alpha.3", permanent: true });
	});

	it("point at releases that exist", () => {
		for (const version of Object.values(LEGACY_RELEASE_VERSIONS)) expect(getRelease(version), version).toBeDefined();
	});
});

describe("inline text", () => {
	it("splits backticked runs out as code", () => {
		expect(inlineRuns("Run `alethia update` now")).toEqual([
			{ text: "Run ", code: false },
			{ text: "alethia update", code: true },
			{ text: " now", code: false },
		]);
		expect(inlineRuns("`a``b`")).toEqual([
			{ text: "a", code: true },
			{ text: "b", code: true },
		]);
	});

	it("keeps an unpaired backtick as text", () => {
		expect(inlineRuns("a ` b")).toEqual([{ text: "a ` b", code: false }]);
		expect(plainText("Run `alethia update`.")).toBe("Run alethia update.");
	});
});

describe("the feed", () => {
	it("escapes text, links each release and lists them in the order given", () => {
		const xml = releasesRss(
			[
				{ version: "1.0.0-alpha.2", title: "Plans & <diffs>", date: "2026-10-31T00:00:00.000Z", summary: "Run `x`.", permalink: "/releases/1.0.0-alpha.2" },
				{ version: "1.0.0-alpha.1", title: "First", date: "2026-09-30T00:00:00.000Z", summary: "One.", permalink: "/releases/1.0.0-alpha.1" },
			],
			"https://example.test/",
		);
		expect(xml).toContain("<title>Alethia 1.0 Early Access 2: Plans &amp; &lt;diffs&gt;</title>");
		expect(xml).toContain("<link>https://example.test/releases/1.0.0-alpha.2</link>");
		expect(xml).toContain("<description>Run x.</description>");
		expect(xml).toContain("<lastBuildDate>Sat, 31 Oct 2026 00:00:00 GMT</lastBuildDate>");
		expect(xml.indexOf("Early Access 2")).toBeLessThan(xml.indexOf("Early Access 1"));
	});
});

/**
 * The release posts in content/releases, as velite parsed them. velite validates the frontmatter
 * against velite.config.ts at build time; these check what a schema cannot: the versions are unique
 * and dated in order, each post covers News changelog posts that exist, and the backfilled
 * component versions are the ones recorded on GitHub.
 */
describe("the release posts", () => {
	const releases = getReleases();

	it("are the three Early Access releases, newest first", () => {
		expect(releases.map((r) => r.version)).toEqual(["1.0.0-alpha.3", "1.0.0-alpha.2", "1.0.0-alpha.1"]);
		expect(releases.map((r) => r.permalink)).toEqual(["/releases/1.0.0-alpha.3", "/releases/1.0.0-alpha.2", "/releases/1.0.0-alpha.1"]);
		expect(releases.map((r) => releaseLabel(r.version).short)).toEqual(["EA 3", "EA 2", "EA 1"]);
	});

	it("are each in a file named for their version", () => {
		for (const r of releases) expect(r.path, r.version).toMatch(new RegExp(`${r.version.replace(/\./g, "\\.")}(\\.mdx)?$`));
	});

	it("are dated in the same order as their versions", () => {
		const dates = releases.map((r) => Date.parse(r.date));
		expect([...dates].sort((a, b) => b - a)).toEqual(dates);
		expect(releases.map((r) => r.date.slice(0, 10))).toEqual(["2026-11-30", "2026-10-31", "2026-09-30"]);
	});

	it("name the CLI and runner versions that were current on their date", () => {
		expect(Object.fromEntries(releases.map((r) => [r.version, r.components]))).toEqual({
			"1.0.0-alpha.3": { cli: "0.15.0", runner: "0.15.0" },
			"1.0.0-alpha.2": { cli: "0.8.0", runner: "0.8.0" },
			"1.0.0-alpha.1": { cli: "0.7.0", runner: "0.7.0" },
		});
		expect(componentChips({ cli: "0.15.0", runner: "v0.15.0" }).map((c) => `${c.name} ${c.version}`)).toEqual([
			"CLI v0.15.0",
			"Runner v0.15.0",
		]);
		expect(componentChips({ runner: "0.8.0" })[0].href).toBe(
			"https://github.com/alethialabs-io/alethialabs/releases/tag/runner-v0.8.0",
		);
	});

	it("each have three highlights and a compiled body", () => {
		for (const r of releases) {
			expect(r.highlights).toHaveLength(3);
			expect(r.code.length).toBeGreaterThan(0);
		}
	});

	it("cover News changelog posts that exist", () => {
		const blogPosts = join(import.meta.dirname, "../../blog/content/posts");
		expect(releases.find((r) => r.version === "1.0.0-alpha.1")?.covers).toEqual(["changelog-2026-08", "changelog-2026-09"]);
		for (const r of releases) {
			for (const slug of r.covers) {
				expect(existsSync(join(blogPosts, `${slug}.mdx`)), `${r.version} covers ${slug}`).toBe(true);
				expect(changelogHref(slug)).toBe(`/news/${slug}`);
			}
		}
		expect(changelogMonth("changelog-2026-11")).toBe("November 2026");
	});

	it("are found by version, and each links to the next newer one", () => {
		expect(getRelease("1.0.0-alpha.2")?.title).toBe("A kubeconfig in one click, and pages that update by themselves");
		expect(getRelease("0.2")).toBeUndefined();
		expect(getNewerRelease("1.0.0-alpha.1")?.version).toBe("1.0.0-alpha.2");
		expect(getNewerRelease("1.0.0-alpha.3")).toBeUndefined();
	});

	it("version the next release after the newest one", () => {
		expect(compareVersions(NEXT_RELEASE.version, releases[0].version)).toBeGreaterThan(0);
	});

	it("use only the MDX components the post renderer provides", () => {
		const dir = join(import.meta.dirname, "../content/releases");
		for (const file of readdirSync(dir).filter((f) => f.endsWith(".mdx"))) {
			const body = readFileSync(join(dir, file), "utf8").replace(/^---[\s\S]*?\n---\n/, "");
			const used = new Set([...body.matchAll(/<([A-Z]\w*)/g)].map((m) => m[1]));
			for (const name of used) expect(["Changes", "Change"], `${file} uses <${name}>`).toContain(name);
		}
	});
});

describe("the Bulgarian releases", () => {
	it("give every release a Bulgarian post with the same number of highlights, and nothing extra", () => {
		const english = getReleases();
		expect(releasesBg.map((r) => r.version).sort()).toEqual(english.map((r) => r.version).sort());
		for (const release of english) {
			const bg = releasesBg.find((r) => r.version === release.version);
			expect(bg?.highlights.length, release.version).toBe(release.highlights.length);
			expect(Boolean(bg?.upgrade), `${release.version} upgrade line`).toBe(Boolean(release.upgrade));
		}
	});

	it("overlay the Bulgarian words on the English facts", () => {
		const bg = getRelease("1.0.0-alpha.3", "bg");
		const en = getRelease("1.0.0-alpha.3");
		expect(bg?.title).toBe("Изтривания, които не те изненадват");
		expect(bg?.date).toBe(en?.date);
		expect(bg?.components).toEqual(en?.components);
		expect(bg?.covers).toEqual(en?.covers);
		expect(getNewerRelease("1.0.0-alpha.1", "bg")?.title).toBe(getRelease("1.0.0-alpha.2", "bg")?.title);
	});

	it("print dates in the page's language", () => {
		expect(releaseDate("2026-11-30", "en")).toBe("30 Nov 2026");
		expect(releaseDate("2026-11-30", "bg")).toBe("30.11.2026 г.");
		expect(changelogMonth("changelog-2026-11", "bg")).toBe("ноември 2026 г.");
	});

	it("name the next release and every goal in Bulgarian, with the same states", () => {
		const bg = localizeNextRelease(NEXT_RELEASE, "bg");
		expect(bg.title).toBe("публичната бета");
		expect(bg.goals.map((g) => [g.id, g.state])).toEqual(NEXT_RELEASE.goals.map((g) => [g.id, g.state]));
		for (const goal of bg.goals) expect(goal.title).toBe(BETA_GOAL_COPY_BG[goal.id].title);
		expect(Object.keys(BETA_GOAL_COPY_BG).sort()).toEqual(Object.keys(BETA_GOAL_COPY).sort());
		expect(localizeNextRelease(NEXT_RELEASE, "en")).toBe(NEXT_RELEASE);
	});

	it("use only the MDX components the post renderer provides", () => {
		const dir = join(import.meta.dirname, "../content/releases/bg");
		for (const file of readdirSync(dir).filter((f) => f.endsWith(".mdx"))) {
			const body = readFileSync(join(dir, file), "utf8").replace(/^---[\s\S]*?\n---\n/, "");
			const used = new Set([...body.matchAll(/<([A-Z]\w*)/g)].map((m) => m[1]));
			for (const name of used) expect(["Changes", "Change"], `${file} uses <${name}>`).toContain(name);
		}
	});
});
