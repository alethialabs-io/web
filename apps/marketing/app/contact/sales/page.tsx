// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { ContactSalesPage, contactSalesMetadata } from "@/components/contact-sales/contact-sales-page";

/** The page's title and description, in the visitor's language. */
export function generateMetadata(): Promise<Metadata> {
	return contactSalesMetadata();
}

// The Turnstile site key is read from the running server's environment, not baked in at build time.
export const dynamic = "force-dynamic";

/**
 * "Talk to sales": the site's one Enterprise form (#8257). It posts to the console's public intake, and
 * the request reaches sales only once its emailed link is opened (`/contact/sales/confirm`). The console
 * links here from its upgrade and SSO screens.
 */
export default function ContactSalesRoute() {
	return <ContactSalesPage />;
}
