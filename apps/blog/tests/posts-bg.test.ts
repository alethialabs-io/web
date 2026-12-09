// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The Bulgarian posts against the English ones, read from content/ directly so the suite needs no
// velite build. velite.config.ts validates the front matter's types; this checks what velite cannot:
// that the two sets of files match, and that a translation kept everything that is not prose.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const POSTS = join(import.meta.dirname, "../content/posts");
const BG = join(POSTS, "bg");

/** The `.mdx` file names in a directory, sorted. */
function mdx(dir: string): string[] {
	return readdirSync(dir)
		.filter((f) => f.endsWith(".mdx"))
		.sort();
}

/** A post file split into its front matter keys and its body. */
function parse(file: string): { keys: string[]; title: string; body: string } {
	const text = readFileSync(file, "utf8");
	const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
	if (!match) throw new Error(`${file} has no front matter block`);
	const front = match[1] ?? "";
	const keys = [...front.matchAll(/^([a-z]\w*):/gm)].map((m) => m[1] ?? "");
	const title = /^title:\s*"?(.*?)"?\s*$/m.exec(front)?.[1] ?? "";
	return { keys, title, body: match[2] ?? "" };
}

/** Every fenced code block, in order: commands and config are never translated. */
function fences(body: string): string[] {
	return [...body.matchAll(/^```[\s\S]*?^```/gm)].map((m) => m[0]);
}

/** The MDX components a body uses, sorted and de-duplicated. */
function components(body: string): string[] {
	return [...new Set([...body.matchAll(/<([A-Z]\w*)/g)].map((m) => m[1] ?? ""))].sort();
}

/** The `#` heading levels, in order. */
function headings(body: string): number[] {
	const prose = body.replace(/^```[\s\S]*?^```/gm, "");
	return [...prose.matchAll(/^(#{1,6})\s/gm)].map((m) => (m[1] ?? "").length);
}

const english = mdx(POSTS);

describe("the Bulgarian posts", () => {
	it("give every English post a Bulgarian file with the same slug, and nothing extra", () => {
		expect(english.length).toBeGreaterThan(0);
		expect(mdx(BG)).toEqual(english);
	});

	it.each(english)("%s carries only the words, with a title", (file) => {
		const { keys, title } = parse(join(BG, file));
		for (const key of keys) expect(["title", "description", "summary", "excerpt"], `${file}: ${key}`).toContain(key);
		expect(keys).toContain("title");
		expect(keys).toContain("description");
		expect(title.length).toBeGreaterThan(0);
		expect(title.length).toBeLessThanOrEqual(140);
	});

	it.each(english)("%s keeps the English post's code, components and headings", (file) => {
		const en = parse(join(POSTS, file)).body;
		const bg = parse(join(BG, file)).body;
		expect(fences(bg)).toEqual(fences(en));
		expect(components(bg)).toEqual(components(en));
		expect(headings(bg)).toEqual(headings(en));
	});
});
