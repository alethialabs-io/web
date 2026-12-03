// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The public "Get the next release by email" box, with double opt-in. Its two halves:
//
//   1. requestReleaseEmails (app/server/actions/releases.ts) checks the address, and emails a link
//      to /releases/confirm#token=… (a signed token, lib/releases/token.ts). Nothing is stored.
//   2. The confirm page sends the token back; confirmReleaseEmails checks it and only then puts the
//      address in the Resend segment release broadcasts go to (subscribeContact below).
//
// The answers never say whether an address was already subscribed, so the form cannot be used to
// find out who reads our release emails.

import { z } from "zod";
import type { ResendClient } from "./resend";

/** The marketing page the confirmation link opens. */
export const RELEASE_CONFIRM_ROUTE = "/releases/confirm";

/** The box's form: a work email, plus a field people never see that bots fill in. */
export const releaseSubscribeSchema = z.object({
	email: z
		.string()
		.trim()
		.min(1, "Enter your email.")
		.max(320, "That address is too long.")
		.pipe(z.email("Enter a valid email address.")),
	website: z.string().max(200).optional(),
});

/** What the form holds. */
export type ReleaseSubscribeInput = z.infer<typeof releaseSubscribeSchema>;

/** The address as the list keeps it: trimmed and lower-case, so one person is one contact. */
export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

/** What the server action answers. */
export type ReleaseSubscribeResult = { ok: true } | { ok: false; error: string };

/** The confirm page's token, the same shape the server action checks. */
export const releaseConfirmTokenSchema = z.string().trim().min(10).max(2048);

/** What confirming came to. */
export type ReleaseConfirmOutcome =
	| { kind: "subscribed" }
	| { kind: "expired" }
	| { kind: "invalid" }
	| { kind: "rate_limited" }
	| { kind: "unavailable" };

/** The settings release emails need from the environment, or null when one is missing. */
export interface ReleaseEmailSettings {
	apiKey: string;
	segmentId: string;
	tokenSecret: string;
	siteUrl: string;
}

/**
 * Reads the settings from `env`. Null unless all three secrets are set: the box then says it is not
 * taking sign-ups, rather than emailing a link that cannot be confirmed.
 */
export function releaseEmailSettings(env: Readonly<Record<string, string | undefined>>): ReleaseEmailSettings | null {
	const apiKey = env.RESEND_RELEASES_API_KEY?.trim();
	const segmentId = env.RESEND_RELEASES_SEGMENT_ID?.trim();
	const tokenSecret = env.RELEASE_EMAILS_TOKEN_SECRET?.trim();
	if (!apiKey || !segmentId || !tokenSecret) return null;
	const siteUrl = (env.NEXT_PUBLIC_SITE_URL?.trim() || "https://alethialabs.io").replace(/\/+$/, "");
	return { apiKey, segmentId, tokenSecret, siteUrl };
}

/** The confirmation link for a token: the token rides in the fragment, which no server logs. */
export function releaseConfirmUrl(siteUrl: string, token: string): string {
	return `${siteUrl.replace(/\/+$/, "")}${RELEASE_CONFIRM_ROUTE}#token=${encodeURIComponent(token)}`;
}

/**
 * Puts `email` on the release list: creates the contact in the segment, or, for an address Resend
 * already knows, clears its unsubscribed flag and adds it to the segment. Clearing the flag is right
 * here because the person has just confirmed, from their own inbox, that they want these emails.
 */
export async function subscribeContact(client: ResendClient, segmentId: string, email: string): Promise<void> {
	const contact = await client.getContact(email);
	if (!contact) {
		await client.createContact(email, segmentId);
		return;
	}
	if (contact.unsubscribed) await client.setUnsubscribed(email, false);
	await client.addToSegment(email, segmentId);
}

/** What the confirm page says for an outcome. */
export interface ReleaseConfirmCopy {
	title: string;
	text: string;
	confirmed: boolean;
}

/** The plain-English copy for each outcome. */
export function releaseConfirmCopy(outcome: ReleaseConfirmOutcome): ReleaseConfirmCopy {
	switch (outcome.kind) {
		case "subscribed":
			return {
				title: "You're subscribed",
				text: "You'll get one email when the next Alethia release ships. Every email has a link to unsubscribe in one click.",
				confirmed: true,
			};
		case "expired":
			return {
				title: "This link has expired",
				text: "Confirmation links work for 7 days. Enter your email in the box on the releases page again and we'll send a new one.",
				confirmed: false,
			};
		case "invalid":
			return {
				title: "This link doesn't work",
				text: "It may have been cut short when it was copied. Open the link from the email again, or sign up again on the releases page.",
				confirmed: false,
			};
		case "rate_limited":
			return {
				title: "Too many tries",
				text: "This link was tried too many times from your network. Wait an hour, then open it again.",
				confirmed: false,
			};
		case "unavailable":
			return {
				title: "We couldn't confirm your subscription",
				text: "Something went wrong on our side. Open the link from the email again in a few minutes.",
				confirmed: false,
			};
	}
}
