// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The marketing site's interface languages — the same two as the console's
 * `apps/console/i18n/locales.ts` in the app repository.
 *
 * English is the source language: every message is written in English first and `messages/en/`
 * is the catalogue the types are derived from. Bulgarian is there because a buyer in Bulgaria
 * must be able to complete the whole purchase path in Bulgarian — the e-shop declaration to the
 * НАП (Наредба Н-18, Приложение 33, field 7.3.4) states that a Bulgarian interface exists.
 *
 * A closed union on purpose, like the console's: a language is added by adding
 * its catalogue, never by passing a string through.
 */
export const LOCALES = ["en", "bg"] as const;

export type Locale = (typeof LOCALES)[number];

const DEFAULT_LOCALE: Locale = "en";

/**
 * The ONLY routes a visitor may see in Bulgarian — each one fully and reliably translated, and each
 * one a Bulgarian buyer needs. Every other route is English, whatever the browser asks for (founder
 * ruling, 2026-12-09: English by default; a page becomes Bulgarian only once it is fully translated;
 * no language switch on the site). A route joins this list in the PR that finishes its translation.
 *
 * - `/pricing` — the page and its catalogue are translated in full.
 * - The legal documents with a Bulgarian text in `@alethialabs/legal`: Terms, Refunds and Consumer
 *   rights carry it inside their own sealed file; Privacy, Cookies and Acceptable use have a
 *   separate translation module. On these the Bulgarian text is rendered AS the page
 *   (`components/legal/legal-shell.tsx`).
 *
 * `/imprint` is NOT here: its body exists in English only, so in Bulgarian it would be a Bulgarian
 * frame around an English page.
 */
export const LOCALIZED_ROUTES: readonly string[] = [
	"/pricing",
	"/terms",
	"/privacy",
	"/cookies",
	"/acceptable-use",
	"/refunds",
	"/consumer-rights",
];

/** Narrows an untrusted value (a cookie, a header) to a supported locale. */
export function isLocale(value: unknown): value is Locale {
	return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * The language for a request: Bulgarian only when `path` is in {@link LOCALIZED_ROUTES} AND the
 * browser's `Accept-Language` prefers Bulgarian over English; else English. No cookie is read: the
 * site offers no language choice to remember.
 *
 * Only the primary subtag is read (`bg-BG` → `bg`), and a `q=0` entry is a refusal, not a
 * preference.
 */
export function resolveLocale(acceptLanguage: string | null, path: string | null): Locale {
	if (!acceptLanguage || path === null || !LOCALIZED_ROUTES.includes(path)) return DEFAULT_LOCALE;
	const ranked = acceptLanguage
		.split(",")
		.map((part, index) => {
			const [tag = "", ...params] = part.trim().split(";");
			const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
			const weight = q === undefined ? 1 : Number.parseFloat(q.slice(2));
			return { lang: tag.toLowerCase().split("-")[0], weight: Number.isFinite(weight) ? weight : 0, index };
		})
		.filter((entry) => entry.weight > 0)
		.sort((a, b) => b.weight - a.weight || a.index - b.index);
	for (const entry of ranked) {
		if (isLocale(entry.lang)) return entry.lang;
	}
	return DEFAULT_LOCALE;
}
