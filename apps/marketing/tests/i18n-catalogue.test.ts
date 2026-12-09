// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The Bulgarian catalogue says everything the English one says, with the same arguments and tags —
// the same check as the console's tests/i18n/catalogue-parity.test.ts in the app repository.

import { describe, expect, it } from "vitest";
import { EN_MESSAGES, MESSAGES } from "@/i18n/messages";
import { LOCALIZED_ROUTES, resolveLocale } from "@/i18n/locales";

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

/** A message's argument names and rich-text tags, sorted. */
function slots(message: string): string {
	const args = [...message.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g)].map((m) => `{${m[1]}}`);
	const tags = [...message.matchAll(/<([A-Za-z_]\w*)>/g)].map((m) => `<${m[1]}>`);
	return [...new Set([...args, ...tags])].sort().join(" ");
}

const english = flatten(EN_MESSAGES);
const bulgarian = flatten(MESSAGES.bg);

describe("message catalogues", () => {
	it("Bulgarian has exactly the English keys", () => {
		expect(english.size).toBeGreaterThan(20);
		expect([...english.keys()].filter((k) => !bulgarian.has(k))).toEqual([]);
		expect([...bulgarian.keys()].filter((k) => !english.has(k))).toEqual([]);
	});

	it("Bulgarian keeps every argument and tag, and no message is empty", () => {
		const mismatched = [...english].flatMap(([key, source]) => {
			const target = bulgarian.get(key) ?? "";
			return slots(source) === slots(target) && target.trim() !== "" ? [] : [key];
		});
		expect(mismatched).toEqual([]);
	});
});

describe("resolveLocale", () => {
	it("is English on every route outside LOCALIZED_ROUTES, whatever the browser prefers", () => {
		expect(resolveLocale("bg-BG,bg;q=0.9", "/")).toBe("en");
		expect(resolveLocale("bg-BG,bg;q=0.9", "/home")).toBe("en");
		expect(resolveLocale("bg-BG,bg;q=0.9", "/imprint")).toBe("en");
		expect(resolveLocale("bg-BG,bg;q=0.9", "/pricing/extra")).toBe("en");
		expect(resolveLocale("bg-BG,bg;q=0.9", null)).toBe("en");
	});

	it("follows a Bulgarian browser on a localized route, and only a Bulgarian one", () => {
		for (const path of LOCALIZED_ROUTES) expect(resolveLocale("bg-BG,bg;q=0.9", path)).toBe("bg");
		expect(resolveLocale("en-US", "/pricing")).toBe("en");
		expect(resolveLocale("de-DE,bg;q=0.7,en;q=0.9", "/pricing")).toBe("en");
		expect(resolveLocale("de-DE,bg;q=0.7", "/terms")).toBe("bg");
		expect(resolveLocale("bg;q=0", "/pricing")).toBe("en");
		expect(resolveLocale(null, "/pricing")).toBe("en");
	});
});
