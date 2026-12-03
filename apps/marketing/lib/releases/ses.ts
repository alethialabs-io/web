// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The Amazon SES (SESv2) calls release emails make. The list is SES's own: the contact list `alethia`
// in the alethia-email account, topic `releases` (default OPT_OUT), so a person is on the list only
// after an explicit OPT_IN. Sends go through the `alethia-releases` configuration set, whose bounce and
// complaint events reach the console's suppression webhook, with ListManagementOptions, so SES fills
// in `{{amazonSESUnsubscribeUrl}}` and adds the one-click List-Unsubscribe header itself.
//
// Everything above SES talks to the small {@link ReleaseSes} interface, so the rules (who is created,
// when a run stops) are tested against a fake without any AWS call. The credentials are the ones the
// site already sends its transactional mail with (ALETHIA_SES_*); this file never logs them, and never
// logs an address.

import {
	AlreadyExistsException,
	CreateContactCommand,
	GetContactCommand,
	ListContactsCommand,
	MessageRejected,
	NotFoundException,
	SESv2Client,
	SendEmailCommand,
	UpdateContactCommand,
	type TopicPreference,
} from "@aws-sdk/client-sesv2";

/** The topic release emails are sent under. The contact list names it; it is not a secret. */
export const RELEASES_TOPIC = "releases";

/** A contact, as far as release emails care. */
export interface ReleaseContact {
	email: string;
	unsubscribeAll: boolean;
	topics: { name: string; status: "OPT_IN" | "OPT_OUT" }[];
	/** Kept as SES holds it, so an update never drops it. */
	attributesData?: string;
}

/** One message to send. */
export interface ReleaseMessage {
	to: string;
	from: string;
	subject: string;
	html: string;
	text: string;
	configurationSet: string;
	/**
	 * The contact list and topic, so SES checks the recipient's subscription, fills in
	 * `{{amazonSESUnsubscribeUrl}}` and adds List-Unsubscribe. Absent only for a review copy to a
	 * colleague who is not on the list (the topic defaults to OPT_OUT, so SES would drop it).
	 */
	listManagement?: { contactList: string; topic: string };
}

/** The SES calls release emails make. */
export interface ReleaseSes {
	/** The contact in `list`, or null when SES has none. */
	getContact(list: string, email: string): Promise<ReleaseContact | null>;
	/** Creates a contact in `list` with these topic preferences. Throws {@link ContactExistsError} if it exists. */
	createContact(list: string, email: string, topics: ReleaseContact["topics"]): Promise<void>;
	/** Replaces a contact's topic preferences and its unsubscribe-all flag, keeping its attributes. */
	updateContact(list: string, contact: ReleaseContact): Promise<void>;
	/** One page of the contacts opted in to `topic`. */
	listOptedIn(list: string, topic: string, nextToken?: string): Promise<{ emails: string[]; nextToken?: string }>;
	/** Sends one message. Throws {@link RecipientRejectedError} when SES rejects this one recipient. */
	send(message: ReleaseMessage): Promise<void>;
}

/** CreateContact found the address already in the list. */
export class ContactExistsError extends Error {
	/** A contact that already exists. */
	constructor() {
		super("the contact already exists");
		this.name = "ContactExistsError";
	}
}

/**
 * SES rejected ONE message (MessageRejected): this recipient is skipped and the run goes on. Every
 * other SES failure means something about the account or the request, and the run stops.
 */
export class RecipientRejectedError extends Error {
	/** A rejected recipient; the address is deliberately not part of the message. */
	constructor() {
		super("SES rejected one recipient");
		this.name = "RecipientRejectedError";
	}
}

/** The settings an SES client is built from: the site's existing sender credentials. */
export interface SesCredentials {
	region: string;
	accessKeyId?: string;
	secretAccessKey?: string;
}

/** Reads a status as SES spells it. */
function status(value: string | undefined): "OPT_IN" | "OPT_OUT" {
	return value === "OPT_IN" ? "OPT_IN" : "OPT_OUT";
}

/** Our topic list in SES's shape. */
function toTopicPreferences(topics: ReleaseContact["topics"]): TopicPreference[] {
	return topics.map((t) => ({ TopicName: t.name, SubscriptionStatus: t.status }));
}

/** The minimal client surface used here, so a test can pass `{ send }`. */
export interface SesSender {
	send(command: object): Promise<unknown>;
}

/** An SESv2 client for `credentials`. Explicit keys when given, else the default AWS chain. */
export function sesClient(credentials: SesCredentials): SESv2Client {
	return new SESv2Client({
		region: credentials.region,
		...(credentials.accessKeyId && credentials.secretAccessKey
			? { credentials: { accessKeyId: credentials.accessKeyId, secretAccessKey: credentials.secretAccessKey } }
			: {}),
	});
}

/** Narrows an unknown SDK answer to an object. */
function record(value: unknown): Record<string, unknown> {
	return typeof value === "object" && value !== null ? Object.fromEntries(Object.entries(value)) : {};
}

/** {@link ReleaseSes} over a real SESv2 client (or anything with its `send`). */
export function createReleaseSes(client: SesSender): ReleaseSes {
	return {
		async getContact(list, email) {
			let answer: unknown;
			try {
				answer = await client.send(new GetContactCommand({ ContactListName: list, EmailAddress: email }));
			} catch (err) {
				if (err instanceof NotFoundException) return null;
				throw err;
			}
			const r = record(answer);
			const prefs = Array.isArray(r.TopicPreferences) ? r.TopicPreferences.map(record) : [];
			return {
				email,
				unsubscribeAll: r.UnsubscribeAll === true,
				topics: prefs
					.filter((p) => typeof p.TopicName === "string")
					.map((p) => ({ name: String(p.TopicName), status: status(typeof p.SubscriptionStatus === "string" ? p.SubscriptionStatus : undefined) })),
				...(typeof r.AttributesData === "string" ? { attributesData: r.AttributesData } : {}),
			};
		},
		async createContact(list, email, topics) {
			try {
				await client.send(
					new CreateContactCommand({
						ContactListName: list,
						EmailAddress: email,
						TopicPreferences: toTopicPreferences(topics),
						UnsubscribeAll: false,
					}),
				);
			} catch (err) {
				if (err instanceof AlreadyExistsException) throw new ContactExistsError();
				throw err;
			}
		},
		async updateContact(list, contact) {
			await client.send(
				new UpdateContactCommand({
					ContactListName: list,
					EmailAddress: contact.email,
					TopicPreferences: toTopicPreferences(contact.topics),
					UnsubscribeAll: contact.unsubscribeAll,
					...(contact.attributesData !== undefined ? { AttributesData: contact.attributesData } : {}),
				}),
			);
		},
		async listOptedIn(list, topic, nextToken) {
			const answer = record(
				await client.send(
					new ListContactsCommand({
						ContactListName: list,
						Filter: { FilteredStatus: "OPT_IN", TopicFilter: { TopicName: topic } },
						PageSize: 100,
						...(nextToken ? { NextToken: nextToken } : {}),
					}),
				),
			);
			const contacts = Array.isArray(answer.Contacts) ? answer.Contacts.map(record) : [];
			return {
				// A contact who chose unsubscribe-all is never sent to, whatever its topic says.
				emails: contacts
					.filter((c) => typeof c.EmailAddress === "string" && c.UnsubscribeAll !== true)
					.map((c) => String(c.EmailAddress)),
				...(typeof answer.NextToken === "string" && answer.NextToken ? { nextToken: answer.NextToken } : {}),
			};
		},
		async send(message) {
			try {
				await client.send(
					new SendEmailCommand({
						FromEmailAddress: message.from,
						Destination: { ToAddresses: [message.to] },
						ConfigurationSetName: message.configurationSet,
						...(message.listManagement
							? { ListManagementOptions: { ContactListName: message.listManagement.contactList, TopicName: message.listManagement.topic } }
							: {}),
						Content: {
							Simple: {
								Subject: { Data: message.subject, Charset: "UTF-8" },
								Body: { Html: { Data: message.html, Charset: "UTF-8" }, Text: { Data: message.text, Charset: "UTF-8" } },
							},
						},
					}),
				);
			} catch (err) {
				if (err instanceof MessageRejected) throw new RecipientRejectedError();
				throw err;
			}
		},
	};
}

/** `topics` with `topic` set to `next`, every other topic kept as it was. */
export function withTopic(topics: ReleaseContact["topics"], topic: string, next: "OPT_IN" | "OPT_OUT"): ReleaseContact["topics"] {
	return [...topics.filter((t) => t.name !== topic), { name: topic, status: next }];
}
