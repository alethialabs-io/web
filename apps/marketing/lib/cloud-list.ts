// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { AVAILABLE_CLOUDS, CLOUD_LABELS, cloudListLabel } from "@repo/cloud-catalog";
import type { Locale } from "@/i18n/locales";

/**
 * The clouds the catalog offers, as a list in `locale`: "AWS, GCP, Azure and Hetzner" in English
 * (the catalog's own wording, `cloudListLabel()`), "AWS, GCP, Azure и Hetzner" in Bulgarian. A
 * hidden cloud drops out of both, because both read the catalog.
 */
export function cloudList(locale: Locale): string {
	if (locale === "en") return cloudListLabel();
	return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(AVAILABLE_CLOUDS.map((slug) => CLOUD_LABELS[slug]));
}
