// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Locale } from "../locales";
import bgCommon from "./bg/common.json";
import bgLegal from "./bg/legal.json";
import bgPricing from "./bg/pricing.json";
import enCommon from "./en/common.json";
import enLegal from "./en/legal.json";
import enPricing from "./en/pricing.json";

/**
 * The English catalogue, one namespace per file. It is the SOURCE: the message types
 * (`i18n/next-intl.d.ts`) are derived from it, and `tests/i18n-catalogue.test.ts` fails when
 * Bulgarian lacks a key English has, carries one English does not, or changes a `{placeholder}`.
 */
export const EN_MESSAGES = {
	common: enCommon,
	legal: enLegal,
	pricing: enPricing,
};

export type Messages = typeof EN_MESSAGES;

/** Every language's catalogue. Bulgarian has the same shape; the test proves it. */
export const MESSAGES: Readonly<Record<Locale, Messages>> = {
	en: EN_MESSAGES,
	bg: {
		common: bgCommon,
		legal: bgLegal,
		pricing: bgPricing,
	},
};
