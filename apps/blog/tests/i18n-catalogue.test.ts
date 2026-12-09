// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// News's message catalogues, held to the marketing site's rule (apps/marketing/tests/
// i18n-catalogue.test.ts): Bulgarian has exactly English's keys and keeps every {argument}.

import { describe, expect, it } from "vitest";
import { resolveLocale } from "../i18n/locales";
import { EN_MESSAGES, MESSAGES } from "../i18n/messages";

type Tree = { readonly [key: string]: string | Tree };

/** Every leaf of a catalogue as `dotted.key → message`. */
function flatten(tree: Tree, prefix = ""): Map<string, string> {
	const out = new Map<string, string>();
	for (const [key, value] of Object.entries(tree)) {
		const path = prefix ? `${prefix}.${key}` : key;
		if (typeof value === "string") out.set(path, value);
		else for (const [k, v] of flatten(value, path)) out.set(k, v);
	}
	return out;
}

/** A message's argument names, sorted. */
function slots(message: string): string {
	return [...new Set([...message.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g)].map((m) => `{${m[1]}}`))].sort().join(" ");
}

const english = flatten(EN_MESSAGES);
const bulgarian = flatten(MESSAGES.bg);

describe("message catalogues", () => {
	it("Bulgarian has exactly the English keys", () => {
		expect(english.size).toBeGreaterThan(20);
		expect([...english.keys()].filter((k) => !bulgarian.has(k))).toEqual([]);
		expect([...bulgarian.keys()].filter((k) => !english.has(k))).toEqual([]);
	});

	it("Bulgarian keeps every argument, and no message is empty", () => {
		const mismatched = [...english].flatMap(([key, source]) => {
			const target = bulgarian.get(key) ?? "";
			return slots(source) === slots(target) && target.trim() !== "" ? [] : [key];
		});
		expect(mismatched).toEqual([]);
	});

	it("names every kind and every filter chip", () => {
		const kinds = ["announcement", "product", "changelog", "engineering", "company"];
		expect(Object.keys(EN_MESSAGES.news.kinds).sort()).toEqual([...kinds].sort());
		expect(Object.keys(EN_MESSAGES.news.emptyKind).sort()).toEqual([...kinds].sort());
		expect(Object.keys(EN_MESSAGES.news.filters).sort()).toEqual([...kinds, "all"].sort());
	});
});

describe("resolveLocale", () => {
	it("is English on every News route, whatever the browser prefers", () => {
		expect(resolveLocale("bg-BG,bg;q=0.9", "/news")).toBe("en");
		expect(resolveLocale("bg-BG,bg;q=0.9", null)).toBe("en");
	});

	it("follows a Bulgarian browser only on a localized route (the marketing site's list)", () => {
		expect(resolveLocale("bg-BG,bg;q=0.9", "/pricing")).toBe("bg");
		expect(resolveLocale("de-DE,bg;q=0.7,en;q=0.9", "/pricing")).toBe("en");
		expect(resolveLocale("bg;q=0", "/pricing")).toBe("en");
	});
});
