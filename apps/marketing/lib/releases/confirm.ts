// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The server half of the public release-email box's double opt-in. NOTHING reaches SES until the
// emailed link is opened and its token checks out: `confirmSubscription` verifies the token first and
// returns before any SES call when it is altered, expired, or signed with another key.
//
// On a good token the address is opted in to the `releases` topic of the SES contact list: a new
// contact is created with that one topic OPT_IN; an existing one has that topic set to OPT_IN and its
// unsubscribe-all flag cleared. Clearing the flag is right HERE and only here: the person has just
// confirmed, from their own inbox, that they want these emails, which is an explicit request that
// outranks an earlier "unsubscribe from everything". Other topics are kept as they were.

import { type ReleaseConfirmOutcome, RELEASE_CONFIRM_ROUTE } from "./subscribe";
import { ContactExistsError, RELEASES_TOPIC, type ReleaseSes, type SesCredentials, withTopic } from "./ses";
import { verifyConfirmToken } from "./token";

/** What the box needs from the environment. */
export interface ReleaseEmailSettings {
	/** The SES contact list (ALETHIA_SES_CONTACT_LIST, `alethia`). */
	contactList: string;
	/** Signs and checks the confirmation links (RELEASE_EMAILS_TOKEN_SECRET). */
	tokenSecret: string;
	/** The site the confirmation link opens. */
	siteUrl: string;
	/** The site's existing SES sender credentials (ALETHIA_SES_*). */
	ses: SesCredentials;
}

/**
 * Reads the settings from `env`. Null unless the token secret and an SES region are set (the contact
 * list defaults to `alethia`): the box then says sign-ups are not working, rather than email a link that cannot be confirmed.
 */
export function releaseEmailSettings(env: Readonly<Record<string, string | undefined>>): ReleaseEmailSettings | null {
	// `alethia` is the alethia-email account's contact list; the console deploy writes it with that
	// default, so the fallback only matters where the variable was never written.
	const contactList = env.ALETHIA_SES_CONTACT_LIST?.trim() || "alethia";
	const tokenSecret = env.RELEASE_EMAILS_TOKEN_SECRET?.trim();
	const region = (env.ALETHIA_SES_REGION || env.AWS_REGION)?.trim();
	if (!contactList || !tokenSecret || !region) return null;
	const siteUrl = (env.NEXT_PUBLIC_SITE_URL?.trim() || "https://alethialabs.io").replace(/\/+$/, "");
	const accessKeyId = env.ALETHIA_SES_ACCESS_KEY_ID?.trim();
	const secretAccessKey = env.ALETHIA_SES_SECRET_ACCESS_KEY?.trim();
	return {
		contactList,
		tokenSecret,
		siteUrl,
		ses: { region, ...(accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : {}) },
	};
}

/** The confirmation link for a token: the token rides in the fragment, which no server logs. */
export function releaseConfirmUrl(siteUrl: string, token: string): string {
	return `${siteUrl.replace(/\/+$/, "")}${RELEASE_CONFIRM_ROUTE}#token=${encodeURIComponent(token)}`;
}

/**
 * Opts `email` in to release emails after a confirmed double opt-in: creates the contact with the
 * `releases` topic OPT_IN, or, when it exists, sets that topic to OPT_IN and clears unsubscribe-all.
 */
export async function subscribeContact(ses: ReleaseSes, contactList: string, email: string): Promise<void> {
	try {
		await ses.createContact(contactList, email, [{ name: RELEASES_TOPIC, status: "OPT_IN" }]);
		return;
	} catch (err) {
		if (!(err instanceof ContactExistsError)) throw err;
	}
	const contact = await ses.getContact(contactList, email);
	if (!contact) throw new Error("the contact existed a moment ago and is gone");
	await ses.updateContact(contactList, {
		...contact,
		unsubscribeAll: false,
		topics: withTopic(contact.topics, RELEASES_TOPIC, "OPT_IN"),
	});
}

/**
 * The confirm link's whole server path, after rate limiting: checks the token, and only for a valid
 * one asks SES to opt the address in. `ses` is built lazily so a bad token never even creates a client.
 */
export async function confirmSubscription(
	token: string,
	settings: Pick<ReleaseEmailSettings, "contactList" | "tokenSecret">,
	ses: () => ReleaseSes,
	now: number = Date.now(),
): Promise<ReleaseConfirmOutcome> {
	const check = verifyConfirmToken(token, settings.tokenSecret, now);
	if (check.kind !== "valid") return check;
	await subscribeContact(ses(), settings.contactList, check.email);
	return { kind: "subscribed" };
}
