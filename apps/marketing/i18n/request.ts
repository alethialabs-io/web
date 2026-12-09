// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { PATH_HEADER } from "@/lib/path-header";
import { resolveLocale } from "./locales";
import { MESSAGES } from "./messages";

/**
 * next-intl's per-request configuration, wired in by `createNextIntlPlugin` in `next.config.ts`.
 *
 * No locale in the URL and no language switch: a page is Bulgarian only when it is one of the fully
 * translated `LOCALIZED_ROUTES` and the browser prefers Bulgarian; everything else is English. The
 * path is the one `proxy.ts` publishes on every page request.
 */
export default getRequestConfig(async () => {
	const headerList = await headers();
	const locale = resolveLocale(headerList.get("accept-language"), headerList.get(PATH_HEADER));
	return { locale, messages: MESSAGES[locale] };
});
