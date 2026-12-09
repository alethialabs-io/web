// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ContactPage, contactMetadata } from "@/components/contact/contact-page";
import { parseContactTopic } from "@/lib/validations/contact.schema";

/** The contact page's title and description, in the visitor's language. */
export function generateMetadata(): Promise<Metadata> {
	return contactMetadata();
}

/**
 * The general contact page. `?topic=demo|other` presets the topic field;
 * anything else — including the retired `?topic=services` — opens on a product demo. `?topic=enterprise`, which older links
 * carry, goes to the contact-sales form, the one Enterprise form (#8257).
 */
export default async function ContactRoute({
	searchParams,
}: {
	searchParams: Promise<{ topic?: string | string[] }>;
}) {
	const { topic } = await searchParams;
	if ((Array.isArray(topic) ? topic[0] : topic) === "enterprise") redirect("/contact/sales");
	return <ContactPage topic={parseContactTopic(topic)} />;
}
