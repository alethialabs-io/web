"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslations } from "next-intl";
import { useFormField } from "@repo/ui/form";
import type { Messages } from "@/i18n/messages";
import { CONTACT_SALES_MAIL } from "@/lib/contact-sales/intake";
import { SALES_MAIL } from "@/lib/validations/contact.schema";

/** A key of the `forms.errors` catalogue. */
type FormErrorKey = keyof Messages["forms"]["errors"];

/** A known English error and the address its sentence names, when it names one. */
interface KnownError {
	key: FormErrorKey;
	email?: string;
}

/**
 * The English errors the site's forms can show, mapped to their catalogue keys.
 *
 * The schemas (`lib/validations/contact.schema.ts`, `lib/contact-sales/intake.ts`,
 * `lib/releases/subscribe.ts`) and the server actions write their messages in English, and their
 * tests hold that English. The forms translate at the last moment, here, by looking the exact
 * sentence up. The boundary: a message this table does not list (zod's own defaults, a sentence
 * the console's intake sends back) is shown as it came, in English, never dropped.
 */
const KNOWN: ReadonlyMap<string, KnownError> = new Map<string, KnownError>([
	["Choose what this is about.", { key: "topic" }],
	["Enter a valid company email.", { key: "companyEmail" }],
	["Tell us your name.", { key: "name" }],
	["Select a country.", { key: "country" }],
	["Enter a valid phone number.", { key: "phone" }],
	["Enter a web address, like acme.com.", { key: "website" }],
	["Please acknowledge to continue.", { key: "consent" }],
	["Select a company size.", { key: "companySize" }],
	["Select a product interest.", { key: "interest" }],
	["Some fields need another look.", { key: "fieldsInvalid" }],
	[
		`That is a lot of messages in a few minutes. Try again shortly, or email ${SALES_MAIL}.`,
		{ key: "contactRateLimited", email: SALES_MAIL },
	],
	[
		`Your message did not go through on our side. Please email ${SALES_MAIL} and we will pick it up there.`,
		{ key: "contactFailed", email: SALES_MAIL },
	],
	["Enter your work email.", { key: "workEmail" }],
	["That address is too long.", { key: "emailTooLong" }],
	["Enter a valid email address.", { key: "email" }],
	["Enter your email.", { key: "emailRequired" }],
	["Enter your company's name.", { key: "company" }],
	["At most 200 characters.", { key: "companyTooLong" }],
	["Tell us what you need.", { key: "need" }],
	["At most 2,000 characters.", { key: "needTooLong" }],
	["The bot check did not go through. Try sending again.", { key: "challengeFailed" }],
	[
		`You have sent this form several times today. Wait a few hours and try again, or email ${CONTACT_SALES_MAIL}.`,
		{ key: "salesRateLimited", email: CONTACT_SALES_MAIL },
	],
	[
		`The form is not taking requests right now. Email ${CONTACT_SALES_MAIL} and a person will reply.`,
		{ key: "salesUnavailable", email: CONTACT_SALES_MAIL },
	],
	[
		`We could not reach our server. Check your connection and try again, or email ${CONTACT_SALES_MAIL}.`,
		{ key: "salesNetwork", email: CONTACT_SALES_MAIL },
	],
	["Sign-ups are not working right now. Try again later.", { key: "signupsDown" }],
	["That is a lot of sign-ups from your network. Try again in an hour.", { key: "signupsRateLimited" }],
]);

/** Returns a function that puts a form's English error into the visitor's language. */
export function useFormErrorText(): (message: string) => string {
	const t = useTranslations("forms.errors");
	return (message) => {
		const known = KNOWN.get(message);
		if (!known) return message;
		return known.email === undefined ? t(known.key) : t(known.key, { email: known.email });
	};
}

/**
 * `@repo/ui/form`'s `FormMessage`, with the field's error put into the visitor's language. Same
 * element, id and slot, so the field's `aria-describedby` still points at it. `className` replaces
 * the default classes rather than merging with them.
 */
export function TranslatedFormMessage({ className = "text-destructive text-sm" }: { className?: string }) {
	const { error, formMessageId } = useFormField();
	const text = useFormErrorText();
	const message = error?.message;
	if (!message) return null;
	return (
		<p data-slot="form-message" id={formMessageId} className={className}>
			{text(String(message))}
		</p>
	);
}
