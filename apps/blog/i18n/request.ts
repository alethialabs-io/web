// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { getRequestConfig } from "next-intl/server";
import type { Locale } from "./locales";
import { MESSAGES } from "./messages";

/**
 * next-intl's per-request configuration, wired in by `createNextIntlPlugin` in `next.config.ts`.
 *
 * News is English: none of its routes is in `LOCALIZED_ROUTES` (`./locales.ts`), and the site offers
 * no language switch (ruling 2026-12-09). The Bulgarian catalogue stays for the day a News page is
 * fully translated and joins that list.
 */
export default getRequestConfig(async () => {
	const locale: Locale = "en";
	return { locale, messages: MESSAGES[locale] };
});
