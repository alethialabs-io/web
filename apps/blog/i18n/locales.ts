// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * News's interface languages: a copy of `apps/marketing/i18n/locales.ts`, kept identical on purpose.
 * News is its own zone (`basePath: "/news"`) on the same origin as the marketing site and the
 * console, and the three read the SAME `NEXT_LOCALE` cookie with the same rules, so a visitor who
 * picks Bulgarian anywhere reads News in Bulgarian too. Copied rather than imported, because one
 * app never imports another's source; change both together.
 *
 * English is the source language: `messages/en/` is the catalogue the types are derived from.
 */
export const LOCALES = ["en", "bg"] as const;

export type Locale = (typeof LOCALES)[number];

const DEFAULT_LOCALE: Locale = "en";

/**
 * The cookie that remembers the visitor's choice. `NEXT_LOCALE` is next-intl's own default name,
 * and it is the SAME cookie the console writes: both apps are served from one origin (the
 * console's `marketing-zones.json`), so a buyer who picks Bulgarian on the pricing page arrives at
 * sign-up already in Bulgarian, and a choice made in the console carries back to the site.
 */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** One year, in seconds — the choice is a preference, not a session. */
const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * The `document.cookie` string that stores a language choice: the whole origin (`path=/`, so the
 * marketing routes see it too), a year, `SameSite=Lax`, and `Secure` on https. Not HttpOnly by
 * nature — the browser sets it — and it carries nothing but the two-letter code.
 */
export function localeCookie(locale: Locale, secure: boolean): string {
	return `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax${secure ? "; secure" : ""}`;
}

/** Narrows an untrusted value (a cookie, a header) to a supported locale. */
export function isLocale(value: unknown): value is Locale {
	return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * The language for a request: an explicit choice (the cookie) wins; with none, the first
 * supported language in `Accept-Language`, by its stated order of preference; else English.
 *
 * Only the primary subtag is read (`bg-BG` → `bg`), and a `q=0` entry is a refusal, not a
 * preference.
 */
export function resolveLocale(cookieValue: string | undefined, acceptLanguage: string | null): Locale {
	if (isLocale(cookieValue)) return cookieValue;
	if (!acceptLanguage) return DEFAULT_LOCALE;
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
