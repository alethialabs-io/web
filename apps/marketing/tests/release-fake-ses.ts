// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// A fake of lib/releases/ses.ts's ReleaseSes for the release-email tests: an in-memory contact list,
// every call recorded. No test talks to AWS.

import { vi } from "vitest";
import { ContactExistsError, type ReleaseContact, type ReleaseMessage, type ReleaseSes } from "../lib/releases/ses";

/** The fake and what it recorded. */
export interface FakeSes extends ReleaseSes {
	contacts: Map<string, ReleaseContact>;
	sent: ReleaseMessage[];
	calls: string[];
}

/** A fake SES holding `contacts`; `onSend` may throw to simulate an SES answer. */
export function fakeSes(contacts: ReleaseContact[] = [], onSend?: (message: ReleaseMessage, index: number) => void): FakeSes {
	const store = new Map(contacts.map((c) => [c.email, c]));
	const sent: ReleaseMessage[] = [];
	const calls: string[] = [];
	return {
		contacts: store,
		sent,
		calls,
		getContact: vi.fn(async (_list: string, email: string) => {
			calls.push("getContact");
			return store.get(email) ?? null;
		}),
		createContact: vi.fn(async (_list: string, email: string, topics: ReleaseContact["topics"]) => {
			calls.push("createContact");
			if (store.has(email)) throw new ContactExistsError();
			store.set(email, { email, unsubscribeAll: false, topics });
		}),
		updateContact: vi.fn(async (_list: string, contact: ReleaseContact) => {
			calls.push("updateContact");
			store.set(contact.email, contact);
		}),
		listOptedIn: vi.fn(async () => {
			calls.push("listOptedIn");
			return { emails: [] };
		}),
		send: vi.fn(async (message: ReleaseMessage) => {
			calls.push("send");
			onSend?.(message, sent.length);
			sent.push(message);
		}),
	};
}
