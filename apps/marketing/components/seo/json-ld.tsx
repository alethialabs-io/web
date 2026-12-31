// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { type JsonLdObject, serializeJsonLd } from "@/lib/seo/structured-data";

/** One JSON-LD block. It renders nothing visible; crawlers read it from the HTML. */
export function JsonLd({ data }: { data: JsonLdObject }) {
	return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
