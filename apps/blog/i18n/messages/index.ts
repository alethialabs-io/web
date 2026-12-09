// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Locale } from "../locales";
import bgCommon from "./bg/common.json";
import bgErrors from "./bg/errors.json";
import bgNews from "./bg/news.json";
import enCommon from "./en/common.json";
import enErrors from "./en/errors.json";
import enNews from "./en/news.json";

/**
 * The English catalogue, one namespace per file. It is the SOURCE: the message types
 * (`i18n/next-intl.d.ts`) are derived from it, and `tests/i18n-catalogue.test.ts` fails when
 * Bulgarian lacks a key English has, carries one English does not, or changes a `{placeholder}`.
 *
 * These are News's own words (the index, a post page, the changelog, the error pages). The header
 * and footer are `@repo/brand`'s and carry their own text in both languages.
 */
export const EN_MESSAGES = {
	common: enCommon,
	errors: enErrors,
	news: enNews,
};

export type Messages = typeof EN_MESSAGES;

/** Every language's catalogue. Bulgarian has the same shape; the test proves it. */
export const MESSAGES: Readonly<Record<Locale, Messages>> = {
	en: EN_MESSAGES,
	bg: {
		common: bgCommon,
		errors: bgErrors,
		news: bgNews,
	},
};
