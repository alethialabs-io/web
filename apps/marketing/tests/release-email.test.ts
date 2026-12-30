// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The release email, from a release post's frontmatter to the HTML SES is given
// (lib/releases/content.ts, lib/releases/release-email.ts, emails/release-announcement.tsx). What must
// hold: the frontmatter shape the release pages write is read, with the version kept as text; a post is
// found by its version, not its file name; the subject and body use the release's label; the email
// carries the title, at most three highlights, the post's URL and SES's unsubscribe placeholder; and it
// has no per-organization box.

import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseFrontmatter, readRelease, releaseFromSource } from "../lib/releases/content";
import {
	nextReleaseLabel,
	releaseEmailTag,
	releaseEmailProps,
	releaseEmailSubject,
	releasePostUrl,
	renderReleaseEmail,
} from "../lib/releases/release-email";

const POST = `---
version: "1.0.0-alpha.3"
title: Deletes that cannot catch you out
date: 2026-11-30
summary: "The console now refuses to delete what is still running, and it says why."
highlights:
  - Nothing live can be deleted, and the dialog says what is in the way.
  - Destroy jobs cannot be re-run. Other re-runs ask first.
  - Runners take only the jobs they can run.
  - Status shows what the console actually observed.
components:
  cli: v0.15.0
  runner: v0.15.0
---

# Body

Text the email does not read.
`;

describe("the release post reader", () => {
	it("reads scalars, a list, and a one-level map", () => {
		expect(parseFrontmatter(POST)).toEqual({
			version: "1.0.0-alpha.3",
			title: "Deletes that cannot catch you out",
			date: "2026-11-30",
			summary: "The console now refuses to delete what is still running, and it says why.",
			highlights: [
				"Nothing live can be deleted, and the dialog says what is in the way.",
				"Destroy jobs cannot be re-run. Other re-runs ask first.",
				"Runners take only the jobs they can run.",
				"Status shows what the console actually observed.",
			],
			components: { cli: "v0.15.0", runner: "v0.15.0" },
		});
	});

	it("keeps every value as text, so 0.10 is not 0.1", () => {
		expect(parseFrontmatter("---\nversion: 0.10\n---\n").version).toBe("0.10");
	});

	it("reads an inline list, with a comma inside quotes", () => {
		expect(parseFrontmatter('---\nhighlights: [one, "two, still two", \'three\']\n---\n').highlights).toEqual(["one", "two, still two", "three"]);
	});

	it("refuses a file with no frontmatter, and a line it does not understand", () => {
		expect(() => parseFrontmatter("# just a heading\n")).toThrow(/no frontmatter/);
		expect(() => parseFrontmatter("---\n  - orphan item\n---\n")).toThrow(/not understood/);
	});

	it("names the field that is wrong", () => {
		expect(() => releaseFromSource(POST.replace('version: "1.0.0-alpha.3"', 'version: "0.3"'), "ea3.mdx")).toThrow(/ea3\.mdx: version: version must be SemVer/);
		expect(() => releaseFromSource(POST.replace('version: "1.0.0-alpha.3"', 'number: "0.3"'), "ea3.mdx")).toThrow(/ea3\.mdx: version/);
		expect(() => releaseFromSource(POST.replace(/highlights:[\s\S]*?components:/, "components:"), "ea3.mdx")).toThrow(/highlights/);
	});

	it("finds a post by its version, whatever the file is called", async () => {
		const dir = await mkdtemp(path.join(tmpdir(), "releases-"));
		await writeFile(path.join(dir, "deletes.mdx"), POST);
		await writeFile(path.join(dir, "older.mdx"), POST.replace('version: "1.0.0-alpha.3"', 'version: "1.0.0-alpha.2"'));
		await writeFile(path.join(dir, "notes.txt"), "not a post");
		await expect(readRelease("1.0.0-alpha.3", dir)).resolves.toMatchObject({
			version: "1.0.0-alpha.3",
			title: "Deletes that cannot catch you out",
		});
		await expect(readRelease("1.0.0-alpha.2", dir)).resolves.toMatchObject({ version: "1.0.0-alpha.2" });
		await expect(readRelease("1.0.0-beta.1", dir)).rejects.toThrow(/no release post/);
		await expect(readRelease("0.3", dir)).rejects.toThrow(/not a release version/);
		await expect(readRelease("latest", dir)).rejects.toThrow(/not a release version/);
	});

	it("refuses two posts that claim the same version", async () => {
		const dir = await mkdtemp(path.join(tmpdir(), "releases-"));
		await writeFile(path.join(dir, "a.mdx"), POST);
		await writeFile(path.join(dir, "b.md"), POST);
		await expect(readRelease("1.0.0-alpha.3", dir)).rejects.toThrow(/more than one/);
	});
});

describe("the release email", () => {
	const release = releaseFromSource(POST);

	it("names the subject by the full label, the once-only tag by the version, and the post", () => {
		expect(releaseEmailSubject(release)).toBe("Alethia 1.0 Early Access 3 — Deletes that cannot catch you out");
		expect(releaseEmailSubject({ version: "1.0.0-beta.1", title: "the public beta" })).toBe("Alethia 1.0 Beta 1 — the public beta");
		// release-email/1.0.0-alpha.3 exists as the alias of the sent release-email/0.3, so this is the
		// tag that refuses a second send of Early Access 3.
		expect(releaseEmailTag("1.0.0-alpha.3")).toBe("release-email/1.0.0-alpha.3");
		expect(releaseEmailTag("1.0.0-beta.1")).toBe("release-email/1.0.0-beta.1");
		expect(releasePostUrl("1.0.0-beta.1")).toBe("https://alethialabs.io/releases/1.0.0-beta.1");
	});

	it("names the next release only when it is newer than this one", () => {
		expect(nextReleaseLabel("1.0.0-alpha.3", "1.0.0-beta.1")).toBe("Alethia 1.0 Beta 1");
		expect(nextReleaseLabel("1.0.0-beta.1", "1.0.0-beta.1")).toBeUndefined();
		expect(nextReleaseLabel("1.0.0-beta.2", "1.0.0-beta.1")).toBeUndefined();
		expect(nextReleaseLabel("1.0.0-beta.1", undefined)).toBeUndefined();
	});

	it("takes at most three highlights", () => {
		expect(releaseEmailProps(release).highlights).toHaveLength(3);
	});

	it("renders the title, the highlights, the link and SES's unsubscribe placeholder", async () => {
		const email = await renderReleaseEmail(release, undefined, "1.0.0-beta.1");
		expect(email.name).toBe("release-email-1.0.0-alpha.3");
		expect(email.subject).toBe("Alethia 1.0 Early Access 3 — Deletes that cannot catch you out");
		expect(email.html).toContain("Deletes that cannot catch you out");
		expect(email.html).toContain("RELEASE EA 3");
		expect(email.html).toContain("Alethia 1.0 Early Access 3 is out.");
		expect(email.html).toContain("Nothing live can be deleted, and the dialog says what is in the way.");
		expect(email.html).toContain("Runners take only the jobs they can run.");
		expect(email.html).not.toContain("Status shows what the console actually observed.");
		expect(email.html).toContain('href="https://alethialabs.io/releases/1.0.0-alpha.3"');
		// Account holders are subscribed by default, so the footer says why and points at the policy
		// that covers it (Privacy Policy v2026-12-04).
		expect(email.text).toContain("You get this because you have an Alethia account or subscribed on our Releases page.");
		expect(email.html).toContain('href="https://alethialabs.io/privacy"');
		expect(email.html).not.toContain("you turned on release emails");
		expect(email.html).toContain("{{amazonSESUnsubscribeUrl}}");
		expect(email.html).toContain("Next is Alethia 1.0 Beta 1.");
		expect(email.html).toContain("Alethia Labs, Sofia, Bulgaria");
		// The header is the website's lockup as a hosted PNG, never an inline SVG Gmail would strip.
		expect(email.html).toContain("https://alethialabs.io/brand/email/alethia-lockup.png");
		expect(email.html).toContain('alt="Alethia Labs"');
		expect(email.html).not.toContain("<svg");
		expect(email.text).toContain("{{amazonSESUnsubscribeUrl}}");
		expect(email.text).toContain("Read the release");
	});

	it("says nothing about what is next when the next release is not newer", async () => {
		const email = await renderReleaseEmail(release, undefined, "1.0.0-alpha.3");
		expect(email.html).not.toContain("Next is");
		expect(email.html).toContain("The next release ships when its goals are met");
	});

	it("has no per-organization box: every recipient gets the same email", async () => {
		const email = await renderReleaseEmail(release);
		expect(email.html).not.toMatch(/for your organization/i);
		expect(email.html).not.toMatch(/runners are on/i);
	});
});

// The email workflow reads the same posts the site renders, with its own small frontmatter reader.
// Every published post must parse there too, or `release-email.yml` fails on the day of a release.
describe("the real release posts", () => {
	const dir = fileURLToPath(new URL("../content/releases", import.meta.url));

	it.each(["1.0.0-alpha.1", "1.0.0-alpha.2", "1.0.0-alpha.3", "1.0.0-alpha.13"])("Alethia %s parses with the email reader", async (version) => {
		const release = await readRelease(version, dir);
		expect(release.version).toBe(version);
		expect(release.highlights.length).toBeGreaterThan(0);
	});
});
