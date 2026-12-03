// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The ONE place the release email reads a release post. The posts are MDX under
// `apps/marketing/content/releases/`, and the frontmatter carries everything the email needs:
//
//   ---
//   version: "1.0.0-alpha.3"
//   title: Deletes that cannot catch you out
//   date: 2026-11-30
//   summary: The console now refuses to delete what is still running, and it says why.
//   highlights:
//     - Nothing live can be deleted, and the dialog says what is in the way.
//     - Destroy jobs cannot be re-run. Other re-runs ask first.
//     - Runners take only the jobs they can run.
//   components:
//     cli: v0.15.0
//     runner: v0.15.0
//   ---
//
// The release pages define that format, and they are built in parallel with this. If the shape
// moves, this file is what changes: the schema below, and at worst the small frontmatter reader.
//
// The reader handles the YAML subset above (scalars, a list of scalars, a one-level map) and nothing
// more, so the email needs no YAML dependency. Every value stays a STRING, on purpose: YAML would read
// an unquoted `0.10` as the float 0.1, and a version is never a number.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { isReleaseVersion } from "./version";

/** Where the release posts live, relative to apps/marketing. */
export const RELEASES_CONTENT_DIR = "content/releases";

/** The frontmatter fields the email reads. Unknown fields are allowed and ignored. */
export const releaseFrontmatterSchema = z.object({
	version: z.string().trim().refine(isReleaseVersion, "version must be SemVer like 1.0.0-beta.1"),
	title: z.string().trim().min(1, "title is empty"),
	date: z.string().trim().min(1, "date is empty"),
	summary: z.string().trim().min(1, "summary is empty"),
	highlights: z.array(z.string().trim().min(1)).min(1, "highlights needs at least one line"),
	components: z.object({ cli: z.string().trim().optional(), runner: z.string().trim().optional() }).optional(),
});

/** A release, as the email sees it. */
export type ReleaseFrontmatter = z.infer<typeof releaseFrontmatterSchema>;

/** A parsed frontmatter value: a scalar, a list of scalars, or a one-level map of scalars. */
type FrontmatterValue = string | string[] | { [key: string]: string };

/** Removes one pair of matching outer quotes from a scalar, and the whitespace around it. */
function unquote(raw: string): string {
	const value = raw.trim();
	if (value.length >= 2) {
		const first = value[0];
		const last = value[value.length - 1];
		if ((first === '"' || first === "'") && first === last) return value.slice(1, -1);
	}
	return value;
}

/** Reads an inline list (`[a, "b, c"]`) into its items. Commas inside quotes do not split. */
function inlineList(raw: string): string[] {
	const inner = raw.trim().slice(1, -1);
	const items: string[] = [];
	let current = "";
	let quote: string | null = null;
	for (const ch of inner) {
		if (quote) {
			if (ch === quote) quote = null;
			current += ch;
		} else if (ch === '"' || ch === "'") {
			quote = ch;
			current += ch;
		} else if (ch === ",") {
			items.push(unquote(current));
			current = "";
		} else {
			current += ch;
		}
	}
	if (current.trim()) items.push(unquote(current));
	return items.filter((item) => item.length > 0);
}

/**
 * The frontmatter block of an MDX source, parsed into plain values. Throws when the source has no
 * `---` block, or when a line in it is not one of the shapes this reader knows.
 */
export function parseFrontmatter(source: string): Record<string, FrontmatterValue> {
	const match = /^﻿?---\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/.exec(source);
	if (!match) throw new Error("no frontmatter block (--- … ---) at the top of the file");
	const lines = (match[1] ?? "").split(/\r?\n/);
	const out: Record<string, FrontmatterValue> = {};
	let open: { key: string; kind: "unknown" | "list" | "map" } | null = null;

	for (const line of lines) {
		if (!line.trim() || line.trimStart().startsWith("#")) continue;
		const indented = /^\s+/.test(line);
		if (indented && open) {
			const item = /^\s+-\s+(.*)$/.exec(line);
			if (item && open.kind !== "map") {
				const list = out[open.key];
				const next = Array.isArray(list) ? list : [];
				next.push(unquote(item[1] ?? ""));
				out[open.key] = next;
				open.kind = "list";
				continue;
			}
			const pair = /^\s+([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
			if (pair && open.kind !== "list") {
				const map = out[open.key];
				const next = typeof map === "object" && !Array.isArray(map) ? map : {};
				next[pair[1] ?? ""] = unquote(pair[2] ?? "");
				out[open.key] = next;
				open.kind = "map";
				continue;
			}
			throw new Error(`frontmatter line not understood: ${line.trim()}`);
		}
		const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
		if (!pair) throw new Error(`frontmatter line not understood: ${line.trim()}`);
		const key = pair[1] ?? "";
		const raw = (pair[2] ?? "").trim();
		if (raw === "") {
			open = { key, kind: "unknown" };
			continue;
		}
		open = null;
		out[key] = raw.startsWith("[") && raw.endsWith("]") ? inlineList(raw) : unquote(raw);
	}
	return out;
}

/** Parses and checks one release post's frontmatter. Throws with the field that is wrong. */
export function releaseFromSource(source: string, file = "release post"): ReleaseFrontmatter {
	const parsed = releaseFrontmatterSchema.safeParse(parseFrontmatter(source));
	if (!parsed.success) {
		const issue = parsed.error.issues[0];
		const where = issue?.path.join(".") || "frontmatter";
		throw new Error(`${file}: ${where}: ${issue?.message ?? "invalid"}`);
	}
	return parsed.data;
}

/**
 * Finds the release at `version` among the `.mdx` and `.md` files in `dir`, by its frontmatter
 * rather than its file name, so the posts can be named however the release pages like. Throws when
 * there is no such release, or when two posts claim the same version.
 */
export async function readRelease(version: string, dir: string): Promise<ReleaseFrontmatter> {
	const wanted = version.trim();
	if (!isReleaseVersion(wanted)) throw new Error(`"${version}" is not a release version like 1.0.0-beta.1`);
	const files = (await readdir(dir)).filter((f) => /\.mdx?$/.test(f)).sort();
	const found: { file: string; release: ReleaseFrontmatter }[] = [];
	for (const file of files) {
		const source = await readFile(path.join(dir, file), "utf8");
		let versionField: FrontmatterValue | undefined;
		try {
			versionField = parseFrontmatter(source).version;
		} catch {
			continue;
		}
		if (typeof versionField === "string" && versionField === wanted) {
			found.push({ file, release: releaseFromSource(source, file) });
		}
	}
	if (found.length === 0) throw new Error(`no release post in ${dir} has version: ${wanted}`);
	if (found.length > 1) throw new Error(`more than one release post claims ${wanted}: ${found.map((f) => f.file).join(", ")}`);
	const only = found[0];
	if (!only) throw new Error(`no release post in ${dir} has version: ${wanted}`);
	return only.release;
}
