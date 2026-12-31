// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { MarketingHome } from "@/components/landing/home/marketing-home";

/**
 * Rendered per request, never at build time: the stage line and the structured data say whether Pro is
 * on sale, from the deployment's checkout keys and today's date in Sofia (`paidAvailability`). A
 * statically built page would keep saying whatever was true when the image was built.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	alternates: { canonical: "/" },
	robots: { index: false, follow: true },
};

/** Authenticated alias for the public homepage, with signed-in header actions. */
export default async function AuthenticatedHomePage() {
	return <MarketingHome homeHref="/home" />;
}
