// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Sending one release email through Amazon SES, written to protect the account's production access
// before anything else. The rules, each enforced here and tested against a fake SES:
//
//   · SLOW. At most one message every {@link MIN_SEND_INTERVAL_MS} (2 per second); the account allows
//     14, and nothing here comes near it.
//   · BOUNDED. `send` mode refuses a list longer than `maxRecipients` before the first message.
//   · STOP ON THE FIRST REAL ERROR. A MessageRejected is about ONE recipient: it is counted and the run
//     goes on. Anything else (throttling, a paused account, bad credentials, a network failure) stops
//     the whole run at once. It is never retried in a loop.
//   · REVIEW FIRST. `review` mode sends only to at most three @alethialabs.io addresses given by hand,
//     and never reads the list.
//   · COUNTS, NOT ADDRESSES. Nothing here logs or returns an address.

import { z } from "zod";
import type { RenderedReleaseEmail } from "./release-email";
import { RecipientRejectedError, type ReleaseSes } from "./ses";

/** Who release emails are from. alethialabs.io is the verified SES identity. */
export const RELEASES_FROM = "Alethia <releases@alethialabs.io>";

/** The slowest-allowed spacing between two sends: 2 messages per second. */
export const MIN_SEND_INTERVAL_MS = 500;

/** The most review addresses one run takes. */
export const MAX_REVIEW_RECIPIENTS = 3;

/** Review copies go only to this domain, so a review run can never reach a customer. */
export const REVIEW_DOMAIN = "alethialabs.io";

/** The default hard cap on a `send` run. */
export const DEFAULT_MAX_RECIPIENTS = 500;

/** A hard stop on the list's pages, so an SES that always says "more" cannot loop forever. */
const MAX_LIST_PAGES = 1000;

/**
 * The `review_to` input: one to three addresses separated by commas or spaces, every one at
 * alethialabs.io. Lower-cased and de-duplicated.
 */
export const reviewRecipientsSchema = z
	.string()
	.transform((raw) => [...new Set(raw.split(/[\s,]+/).map((a) => a.trim().toLowerCase()).filter(Boolean))])
	.pipe(
		z
			.array(
				z
					.email("review_to holds something that is not an email address")
					.refine((a) => a.endsWith(`@${REVIEW_DOMAIN}`), `review_to may only name @${REVIEW_DOMAIN} addresses`),
			)
			.min(1, "review mode needs at least one address in review_to")
			.max(MAX_REVIEW_RECIPIENTS, `review_to takes at most ${MAX_REVIEW_RECIPIENTS} addresses`),
	);

/** `max_recipients`: a whole number from 1 to 10,000. */
export const maxRecipientsSchema = z.coerce.number().int().min(1).max(10_000);

/** The list is longer than the run's cap; nothing was sent. */
export class TooManyRecipientsError extends Error {
	/** Says how many there are against the cap. */
	constructor(count: number, max: number) {
		super(`the list holds at least ${count} opted-in contacts, more than max_recipients=${max}; nothing was sent`);
		this.name = "TooManyRecipientsError";
	}
}

/** The run stopped on an SES error that was not about one recipient. */
export class SendStoppedError extends Error {
	readonly sent: number;
	readonly rejected: number;

	/** Records how far the run got, and the SES error's name (never its addresses). */
	constructor(sent: number, rejected: number, cause: unknown) {
		const name = cause instanceof Error ? cause.name : "unknown error";
		super(`stopped after ${sent} sent and ${rejected} rejected: SES answered ${name}`);
		this.name = "SendStoppedError";
		this.sent = sent;
		this.rejected = rejected;
	}
}

/**
 * Every address opted in to `topic` in `list`, following the pages. Throws {@link TooManyRecipientsError}
 * as soon as the count passes `max`, so an oversized list is refused before any message.
 */
export async function collectOptedIn(ses: ReleaseSes, list: string, topic: string, max: number): Promise<string[]> {
	const all = new Set<string>();
	let token: string | undefined;
	for (let page = 0; page < MAX_LIST_PAGES; page++) {
		const answer = await ses.listOptedIn(list, topic, token);
		for (const email of answer.emails) all.add(email.toLowerCase());
		if (all.size > max) throw new TooManyRecipientsError(all.size, max);
		if (!answer.nextToken) return [...all];
		token = answer.nextToken;
	}
	throw new Error(`the contact list did not end after ${MAX_LIST_PAGES} pages`);
}

/** Where and how a run sends. */
export interface SendSettings {
	configurationSet: string;
	/** The contact list and topic the message is sent under; absent for a review copy. */
	listManagement?: { contactList: string; topic: string };
}

/** The clock a run is throttled by; a test passes a fake one. */
export interface SendClock {
	now(): number;
	sleep(ms: number): Promise<void>;
}

/** The real clock. */
export const realClock: SendClock = {
	now: () => Date.now(),
	sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** How a run ended. */
export interface SendReport {
	sent: number;
	rejected: number;
}

/**
 * Sends `email` to each recipient, one at a time, at most one per {@link MIN_SEND_INTERVAL_MS}. A
 * per-recipient rejection is counted and skipped; any other error throws {@link SendStoppedError}
 * at once, before another message is attempted.
 */
export async function sendToRecipients(
	ses: ReleaseSes,
	recipients: readonly string[],
	email: Pick<RenderedReleaseEmail, "subject" | "html" | "text">,
	settings: SendSettings,
	clock: SendClock = realClock,
): Promise<SendReport> {
	let sent = 0;
	let rejected = 0;
	let last = Number.NEGATIVE_INFINITY;
	for (const to of recipients) {
		const wait = last + MIN_SEND_INTERVAL_MS - clock.now();
		if (wait > 0) await clock.sleep(wait);
		last = clock.now();
		try {
			await ses.send({
				to,
				from: RELEASES_FROM,
				subject: email.subject,
				html: email.html,
				text: email.text,
				configurationSet: settings.configurationSet,
				...(settings.listManagement ? { listManagement: settings.listManagement } : {}),
			});
			sent++;
		} catch (err) {
			if (err instanceof RecipientRejectedError) {
				rejected++;
				continue;
			}
			throw new SendStoppedError(sent, rejected, err);
		}
	}
	return { sent, rejected };
}
