// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Locale } from "../locales";
import bgAbout from "./bg/about.json";
import bgBrand from "./bg/brand.json";
import bgCommon from "./bg/common.json";
import bgContact from "./bg/contact.json";
import bgEnterprise from "./bg/enterprise.json";
import bgErrors from "./bg/errors.json";
import bgForms from "./bg/forms.json";
import bgHome from "./bg/home.json";
import bgLegal from "./bg/legal.json";
import bgOpenSource from "./bg/openSource.json";
import bgPricing from "./bg/pricing.json";
import bgReleases from "./bg/releases.json";
import enAbout from "./en/about.json";
import enBrand from "./en/brand.json";
import enCommon from "./en/common.json";
import enContact from "./en/contact.json";
import enEnterprise from "./en/enterprise.json";
import enErrors from "./en/errors.json";
import enForms from "./en/forms.json";
import enHome from "./en/home.json";
import enLegal from "./en/legal.json";
import enOpenSource from "./en/openSource.json";
import enPricing from "./en/pricing.json";
import enReleases from "./en/releases.json";

/**
 * The English catalogue, one namespace per file. It is the SOURCE: the message types
 * (`i18n/next-intl.d.ts`) are derived from it, and `tests/i18n-catalogue.test.ts` fails when
 * Bulgarian lacks a key English has, carries one English does not, or changes a `{placeholder}`.
 */
export const EN_MESSAGES = {
	about: enAbout,
	brand: enBrand,
	common: enCommon,
	contact: enContact,
	enterprise: enEnterprise,
	errors: enErrors,
	forms: enForms,
	home: enHome,
	legal: enLegal,
	openSource: enOpenSource,
	pricing: enPricing,
	releases: enReleases,
};

export type Messages = typeof EN_MESSAGES;

/** Every language's catalogue. Bulgarian has the same shape; the test proves it. */
export const MESSAGES: Readonly<Record<Locale, Messages>> = {
	en: EN_MESSAGES,
	bg: {
		about: bgAbout,
		brand: bgBrand,
		common: bgCommon,
		contact: bgContact,
		enterprise: bgEnterprise,
		errors: bgErrors,
		forms: bgForms,
		home: bgHome,
		legal: bgLegal,
		openSource: bgOpenSource,
		pricing: bgPricing,
		releases: bgReleases,
	},
};
