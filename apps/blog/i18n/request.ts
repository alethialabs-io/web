// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { LOCALE_COOKIE, resolveLocale } from "./locales";
import { MESSAGES } from "./messages";

/**
 * next-intl's per-request configuration, wired in by `createNextIntlPlugin` in `next.config.ts`.
 *
 * No locale in the URL: the language is the visitor's stored choice (the `NEXT_LOCALE` cookie the
 * language switch writes, shared with the console on the same origin), else the browser's
 * `Accept-Language`, else English. News resolves a request exactly as the marketing site and the
 * console do (`./locales.ts` is a copy of the site's), so a reader never crosses from one language
 * into the other between the home page and a post.
 */
export default getRequestConfig(async () => {
	const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
	const locale = resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value, headerList.get("accept-language"));
	return { locale, messages: MESSAGES[locale] };
});
