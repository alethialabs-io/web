// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The public release-email box (lib/releases/subscribe.ts). What must hold: the form refuses what is
// not an email address with a plain-English message; the box is off unless every secret is set; the
// confirmation link carries its token in the fragment; and confirming creates a contact in the segment,
// or brings back one who had unsubscribed.

import { describe, expect, it, vi } from "vitest";
import type { ResendClient, ResendContact } from "../lib/releases/resend";
import {
	normalizeEmail,
	releaseConfirmCopy,
	releaseConfirmTokenSchema,
	releaseConfirmUrl,
	releaseEmailSettings,
	releaseSubscribeSchema,
	subscribeContact,
	type ReleaseConfirmOutcome,
} from "../lib/releases/subscribe";

/** A Resend client whose every method is a spy; `contact` is what getContact answers. */
function fakeClient(contact: ResendContact | null): ResendClient {
	return {
		getContact: vi.fn(async () => contact),
		createContact: vi.fn(async () => undefined),
		setUnsubscribed: vi.fn(async () => undefined),
		addToSegment: vi.fn(async () => undefined),
		listBroadcasts: vi.fn(async () => []),
		createBroadcast: vi.fn(async () => "b_1"),
		updateBroadcast: vi.fn(async () => undefined),
		sendBroadcast: vi.fn(async () => undefined),
	};
}

describe("the subscribe form", () => {
	it("accepts an address, trimmed", () => {
		const parsed = releaseSubscribeSchema.safeParse({ email: "  Jordan@Acme.com " });
		expect(parsed.success).toBe(true);
		expect(parsed.data?.email).toBe("Jordan@Acme.com");
	});

	it.each([
		["", "Enter your email."],
		["   ", "Enter your email."],
		["jordan", "Enter a valid email address."],
		["jordan@", "Enter a valid email address."],
		[`${"a".repeat(320)}@acme.com`, "That address is too long."],
	])("refuses %j with %j", (email, message) => {
		const parsed = releaseSubscribeSchema.safeParse({ email });
		expect(parsed.success).toBe(false);
		expect(parsed.error?.issues[0]?.message).toBe(message);
	});

	it("keeps the honeypot so the server can drop bots", () => {
		const parsed = releaseSubscribeSchema.safeParse({ email: "jordan@acme.com", website: "https://spam.example" });
		expect(parsed.data?.website).toBe("https://spam.example");
	});

	it("files one person under one lower-case address", () => {
		expect(normalizeEmail("  Jordan@Acme.COM ")).toBe("jordan@acme.com");
	});

	it("bounds the confirm token's size before it is checked", () => {
		expect(releaseConfirmTokenSchema.safeParse("short").success).toBe(false);
		expect(releaseConfirmTokenSchema.safeParse("x".repeat(3000)).success).toBe(false);
		expect(releaseConfirmTokenSchema.safeParse("abcdefghij.klmnop").success).toBe(true);
	});
});

describe("settings", () => {
	const full = { RESEND_RELEASES_API_KEY: "k", RESEND_RELEASES_SEGMENT_ID: "seg", RELEASE_EMAILS_TOKEN_SECRET: "s" };

	it("is on only when the key, the segment and the token secret are all set", () => {
		expect(releaseEmailSettings(full)).toEqual({ apiKey: "k", segmentId: "seg", tokenSecret: "s", siteUrl: "https://alethialabs.io" });
		for (const missing of Object.keys(full)) {
			expect(releaseEmailSettings({ ...full, [missing]: " " })).toBeNull();
		}
	});

	it("uses the deployment's site URL, without a trailing slash", () => {
		expect(releaseEmailSettings({ ...full, NEXT_PUBLIC_SITE_URL: "https://preview.example/" })?.siteUrl).toBe("https://preview.example");
	});

	it("puts the token in the fragment of the confirm page", () => {
		expect(releaseConfirmUrl("https://alethialabs.io/", "abc.def")).toBe("https://alethialabs.io/releases/confirm#token=abc.def");
	});
});

describe("subscribeContact", () => {
	it("creates a new address as a subscribed contact in the segment", async () => {
		const client = fakeClient(null);
		await subscribeContact(client, "seg", "jordan@acme.com");
		expect(client.createContact).toHaveBeenCalledWith("jordan@acme.com", "seg");
		expect(client.addToSegment).not.toHaveBeenCalled();
		expect(client.setUnsubscribed).not.toHaveBeenCalled();
	});

	it("brings back an address that had unsubscribed, and adds it to the segment", async () => {
		const client = fakeClient({ id: "c_1", email: "jordan@acme.com", unsubscribed: true });
		await subscribeContact(client, "seg", "jordan@acme.com");
		expect(client.setUnsubscribed).toHaveBeenCalledWith("jordan@acme.com", false);
		expect(client.addToSegment).toHaveBeenCalledWith("jordan@acme.com", "seg");
		expect(client.createContact).not.toHaveBeenCalled();
	});

	it("only adds a subscribed contact to the segment", async () => {
		const client = fakeClient({ id: "c_1", email: "jordan@acme.com", unsubscribed: false });
		await subscribeContact(client, "seg", "jordan@acme.com");
		expect(client.setUnsubscribed).not.toHaveBeenCalled();
		expect(client.addToSegment).toHaveBeenCalledWith("jordan@acme.com", "seg");
	});
});

describe("the confirm page's copy", () => {
	it.each<ReleaseConfirmOutcome["kind"]>(["subscribed", "expired", "invalid", "rate_limited", "unavailable"])("has a title and a sentence for %s", (kind) => {
		const copy = releaseConfirmCopy({ kind });
		expect(copy.title.length).toBeGreaterThan(0);
		expect(copy.text.length).toBeGreaterThan(0);
		expect(copy.confirmed).toBe(kind === "subscribed");
	});
});
