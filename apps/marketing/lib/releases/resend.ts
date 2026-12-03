// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The few Resend API calls release emails make, over plain fetch (no SDK dependency). Checked against
// https://resend.com/docs/api-reference on 2026-12-03. Resend renamed Audiences to SEGMENTS: contacts
// are now global to the account, a contact joins a segment, and a broadcast is sent to a segment.
// `unsubscribed` on a contact is global too: it is what Resend's one-click unsubscribe link sets.
//
//   GET    /contacts/{id|email}                         retrieve a contact (404 when there is none)
//   POST   /contacts                                     create { email, unsubscribed, segments: [{ id }] }
//   PATCH  /contacts/{id|email}                          update { unsubscribed }
//   POST   /contacts/{id|email}/segments/{segment_id}    add a contact to a segment
//   GET    /broadcasts?limit=&after=                     list broadcasts { data, has_more }
//   POST   /broadcasts                                   create { segment_id, from, subject, html, text, name, send? }
//   PATCH  /broadcasts/{id}                              update a draft
//   POST   /broadcasts/{id}/send                         send a draft
//
// The API key is a parameter, never read here, so nothing in this file can print it.

import { z } from "zod";

/** Resend's API origin. */
export const RESEND_API = "https://api.resend.com";

/** A contact, as far as release emails care. */
export interface ResendContact {
	id: string;
	email: string;
	unsubscribed: boolean;
}

/** A broadcast, as far as the duplicate-send guard cares. */
export interface ResendBroadcast {
	id: string;
	name: string | null;
	status: string;
}

/** The fields a broadcast is created or updated with. */
export interface BroadcastContent {
	segmentId: string;
	from: string;
	subject: string;
	html: string;
	text: string;
	name: string;
	replyTo?: string;
}

/** A call Resend refused. `status` is the HTTP status; the message is Resend's, which holds no secret. */
export class ResendError extends Error {
	readonly status: number;

	/** Wraps Resend's answer to `what`. */
	constructor(what: string, status: number, message: string) {
		super(`Resend ${what} failed (${status}): ${message}`);
		this.name = "ResendError";
		this.status = status;
	}
}

const contactAnswer = z.object({ id: z.string(), email: z.string(), unsubscribed: z.boolean().optional() });
const idAnswer = z.object({ id: z.string() });
const broadcastList = z.object({
	data: z.array(z.object({ id: z.string(), name: z.string().nullable().optional(), status: z.string() })),
	has_more: z.boolean().optional(),
});
const errorAnswer = z.object({ message: z.string() });

/** The small client the release-email code talks to. Every method throws {@link ResendError} on a refusal. */
export interface ResendClient {
	/** The contact with this address, or null when Resend has none. */
	getContact(email: string): Promise<ResendContact | null>;
	/** Creates a subscribed contact in `segmentId`. */
	createContact(email: string, segmentId: string): Promise<void>;
	/** Sets a contact's global unsubscribed flag. */
	setUnsubscribed(email: string, unsubscribed: boolean): Promise<void>;
	/** Adds an existing contact to a segment. Adding one already in it is not an error. */
	addToSegment(email: string, segmentId: string): Promise<void>;
	/** Every broadcast in the account, following the pages. */
	listBroadcasts(): Promise<ResendBroadcast[]>;
	/** Creates a broadcast, sending it at once when `send` is true. Answers its id. */
	createBroadcast(content: BroadcastContent, send: boolean): Promise<string>;
	/** Replaces a draft broadcast's content. */
	updateBroadcast(id: string, content: BroadcastContent): Promise<void>;
	/** Sends a draft broadcast. */
	sendBroadcast(id: string): Promise<void>;
}

/** A broadcast's body in Resend's field names. */
function broadcastBody(content: BroadcastContent): Record<string, string> {
	return {
		segment_id: content.segmentId,
		from: content.from,
		subject: content.subject,
		html: content.html,
		text: content.text,
		name: content.name,
		...(content.replyTo ? { reply_to: content.replyTo } : {}),
	};
}

/** A client for the Resend API authenticated with `apiKey`. `fetchImpl` is for tests. */
export function createResendClient(apiKey: string, fetchImpl: typeof fetch = fetch): ResendClient {
	/** One call; answers the parsed JSON body, or null for a 404 when `allow404`. */
	async function call(what: string, method: string, path: string, body?: unknown, allow404 = false): Promise<unknown> {
		const res = await fetchImpl(`${RESEND_API}${path}`, {
			method,
			headers: {
				authorization: `Bearer ${apiKey}`,
				"content-type": "application/json",
				"user-agent": "alethia-release-emails",
			},
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
		});
		const answer: unknown = await res.json().catch(() => null);
		if (res.status === 404 && allow404) return null;
		if (!res.ok) {
			const parsed = errorAnswer.safeParse(answer);
			throw new ResendError(what, res.status, parsed.success ? parsed.data.message : res.statusText || "no message");
		}
		return answer;
	}

	/** The path segment for a contact named by address. */
	const contactPath = (email: string) => `/contacts/${encodeURIComponent(email)}`;

	return {
		async getContact(email) {
			const answer = await call("contact lookup", "GET", contactPath(email), undefined, true);
			if (answer === null) return null;
			const parsed = contactAnswer.parse(answer);
			return { id: parsed.id, email: parsed.email, unsubscribed: parsed.unsubscribed ?? false };
		},
		async createContact(email, segmentId) {
			await call("contact create", "POST", "/contacts", { email, unsubscribed: false, segments: [{ id: segmentId }] });
		},
		async setUnsubscribed(email, unsubscribed) {
			await call("contact update", "PATCH", contactPath(email), { unsubscribed });
		},
		async addToSegment(email, segmentId) {
			await call("segment add", "POST", `${contactPath(email)}/segments/${encodeURIComponent(segmentId)}`);
		},
		async listBroadcasts() {
			const all: ResendBroadcast[] = [];
			let after: string | null = null;
			// A hard stop, so a server that always says has_more cannot loop forever.
			for (let page = 0; page < 100; page++) {
				const query: string = after ? `?limit=100&after=${encodeURIComponent(after)}` : "?limit=100";
				const parsed = broadcastList.parse(await call("broadcast list", "GET", `/broadcasts${query}`));
				for (const b of parsed.data) all.push({ id: b.id, name: b.name ?? null, status: b.status });
				const last = parsed.data[parsed.data.length - 1];
				if (!parsed.has_more || !last) return all;
				after = last.id;
			}
			throw new Error("Resend broadcast list did not end after 100 pages");
		},
		async createBroadcast(content, send) {
			const answer = await call("broadcast create", "POST", "/broadcasts", { ...broadcastBody(content), ...(send ? { send: true } : {}) });
			return idAnswer.parse(answer).id;
		},
		async updateBroadcast(id, content) {
			await call("broadcast update", "PATCH", `/broadcasts/${encodeURIComponent(id)}`, broadcastBody(content));
		},
		async sendBroadcast(id) {
			await call("broadcast send", "POST", `/broadcasts/${encodeURIComponent(id)}/send`, {});
		},
	};
}
