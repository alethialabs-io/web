// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { MarketingHome } from "@/components/landing/home/marketing-home";

/**
 * Rendered per request, never at build time: the stage line and the structured data say whether Pro is
 * on sale, from the deployment's checkout keys and today's date in Sofia (`paidAvailability`). A
 * statically built page would keep saying whatever was true when the image was built.
 */
export const dynamic = "force-dynamic";

/**
 * Alethia Labs public home page: a statement, the film, the official releases and four
 * blog posts. The structure and the feeds are described on `MarketingHome`.
 */
export default async function HomePage() {
	return <MarketingHome />;
}
