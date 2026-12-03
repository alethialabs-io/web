// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NEXT_RELEASE } from "../content/releases/next";
import { changelogHref, changelogMonth, componentChips, getNewerRelease, getRelease, getReleases } from "../lib/releases";
import { releasesRss } from "../lib/releases/feed";
import { countGoals, goalCountLabel, type ReleaseGoal } from "../lib/releases/goals";
import { compareReleaseNumbers, newerRelease, newestFirst, parseReleaseNumber } from "../lib/releases/order";
import { inlineRuns, plainText } from "../lib/releases/text";

describe("release numbers", () => {
	it("parse as major.minor and nothing else", () => {
		expect(parseReleaseNumber("0.3")).toEqual([0, 3]);
		expect(parseReleaseNumber("12.04")).toEqual([12, 4]);
		for (const bad of ["0", "0.3.1", "v0.3", " 0.3", "0.x"]) {
			expect(() => parseReleaseNumber(bad)).toThrow();
		}
	});

	it("compare as two integers, not as text or a decimal", () => {
		expect(compareReleaseNumbers("0.10", "0.9")).toBeGreaterThan(0);
		expect(compareReleaseNumbers("1.0", "0.12")).toBeGreaterThan(0);
		expect(compareReleaseNumbers("0.2", "0.3")).toBeLessThan(0);
		expect(compareReleaseNumbers("0.3", "0.3")).toBe(0);
	});

	it("order newest first without changing the input", () => {
		const input = [{ number: "0.9" }, { number: "0.10" }, { number: "0.1" }];
		expect(newestFirst(input).map((r) => r.number)).toEqual(["0.10", "0.9", "0.1"]);
		expect(input.map((r) => r.number)).toEqual(["0.9", "0.10", "0.1"]);
	});

	it("find the release right after a given one, and none after the newest", () => {
		const list = [{ number: "0.1" }, { number: "0.3" }, { number: "0.2" }];
		expect(newerRelease(list, "0.1")?.number).toBe("0.2");
		expect(newerRelease(list, "0.2")?.number).toBe("0.3");
		expect(newerRelease(list, "0.3")).toBeUndefined();
	});
});

describe("goal counting", () => {
	const goal = (state: ReleaseGoal["state"]): ReleaseGoal => ({ title: state, detail: "", state });

	it("counts only goals marked met; in progress is not met", () => {
		expect(countGoals([goal("met"), goal("in-progress"), goal("not-started"), goal("met")])).toEqual({ met: 2, total: 4 });
		expect(countGoals([])).toEqual({ met: 0, total: 0 });
	});

	it("labels the count in words", () => {
		expect(goalCountLabel({ met: 3, total: 6 })).toBe("3 of 6 goals met");
		expect(goalCountLabel({ met: 0, total: 1 })).toBe("0 of 1 goal met");
	});

	it("the next release's goals are the six drafted ones, each with a known state", () => {
		expect(NEXT_RELEASE.number).toBe("0.4");
		// The drafts stay off the site until the real goals are set (ruling 2026-12-03).
		expect(NEXT_RELEASE.published).toBe(false);
		expect(NEXT_RELEASE.goals).toHaveLength(6);
		for (const g of NEXT_RELEASE.goals) {
			expect(["met", "in-progress", "not-started"]).toContain(g.state);
			expect(g.title.length).toBeGreaterThan(0);
			expect(g.detail.length).toBeGreaterThan(0);
		}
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
				{ number: "0.2", title: "Plans & <diffs>", date: "2026-10-31T00:00:00.000Z", summary: "Run `x`.", permalink: "/releases/0.2" },
				{ number: "0.1", title: "First", date: "2026-09-30T00:00:00.000Z", summary: "One.", permalink: "/releases/0.1" },
			],
			"https://example.test/",
		);
		expect(xml).toContain("<title>Alethia 0.2: Plans &amp; &lt;diffs&gt;</title>");
		expect(xml).toContain("<link>https://example.test/releases/0.2</link>");
		expect(xml).toContain("<description>Run x.</description>");
		expect(xml).toContain("<lastBuildDate>Sat, 31 Oct 2026 00:00:00 GMT</lastBuildDate>");
		expect(xml.indexOf("Alethia 0.2")).toBeLessThan(xml.indexOf("Alethia 0.1"));
	});
});

/**
 * The release posts in content/releases, as velite parsed them. velite validates the frontmatter
 * against velite.config.ts at build time; these check what a schema cannot: the numbers are unique
 * and dated in order, each post covers News changelog posts that exist, and the backfilled
 * component versions are the ones recorded on GitHub.
 */
describe("the release posts", () => {
	const releases = getReleases();

	it("are the three backfilled releases, newest first", () => {
		expect(releases.map((r) => r.number)).toEqual(["0.3", "0.2", "0.1"]);
		expect(releases.map((r) => r.permalink)).toEqual(["/releases/0.3", "/releases/0.2", "/releases/0.1"]);
	});

	it("are dated in the same order as their numbers", () => {
		const dates = releases.map((r) => Date.parse(r.date));
		expect([...dates].sort((a, b) => b - a)).toEqual(dates);
		expect(releases.map((r) => r.date.slice(0, 10))).toEqual(["2026-11-30", "2026-10-31", "2026-09-30"]);
	});

	it("name the CLI and runner versions that were current on their date", () => {
		expect(Object.fromEntries(releases.map((r) => [r.number, r.components]))).toEqual({
			"0.3": { cli: "0.15.0", runner: "0.15.0" },
			"0.2": { cli: "0.8.0", runner: "0.8.0" },
			"0.1": { cli: "0.7.0", runner: "0.7.0" },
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
		expect(releases.find((r) => r.number === "0.1")?.covers).toEqual(["changelog-2026-08", "changelog-2026-09"]);
		for (const r of releases) {
			for (const slug of r.covers) {
				expect(existsSync(join(blogPosts, `${slug}.mdx`)), `${r.number} covers ${slug}`).toBe(true);
				expect(changelogHref(slug)).toBe(`/news/${slug}`);
			}
		}
		expect(changelogMonth("changelog-2026-11")).toBe("November 2026");
	});

	it("are found by number, and each links to the next newer one", () => {
		expect(getRelease("0.2")?.title).toBe("A kubeconfig in one click, and pages that update by themselves");
		expect(getRelease("0.9")).toBeUndefined();
		expect(getNewerRelease("0.1")?.number).toBe("0.2");
		expect(getNewerRelease("0.3")).toBeUndefined();
	});

	it("number the next release after the newest one", () => {
		expect(compareReleaseNumbers(NEXT_RELEASE.number, releases[0].number)).toBeGreaterThan(0);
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
