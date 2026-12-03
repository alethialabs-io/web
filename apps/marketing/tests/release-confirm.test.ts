// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The confirm path of the public release-email box (lib/releases/confirm.ts). What must hold: NO
// contact is created, and SES is not even reached, unless the emailed token is genuine and in date;
// a confirmed new address becomes a contact opted in to `releases` only; a confirmed existing contact
// has that topic set to OPT_IN and unsubscribe-all cleared (an explicit re-request), its other topics
// and attributes kept; and the box is off unless the token secret and a region exist.

import { describe, expect, it, vi } from "vitest";
import { confirmSubscription, releaseConfirmUrl, releaseEmailSettings, subscribeContact } from "../lib/releases/confirm";
import { RELEASES_TOPIC } from "../lib/releases/ses";
import { signConfirmToken } from "../lib/releases/token";
import { fakeSes } from "./release-fake-ses";

const SECRET = "s".repeat(64);
const OTHER = "o".repeat(64);
const NOW = Date.UTC(2026, 11, 3, 12, 0, 0);
const SETTINGS = { contactList: "alethia", tokenSecret: SECRET };

describe("confirmSubscription", () => {
	it.each([
		["a token signed with another key", () => signConfirmToken("jordan@acme.com", OTHER, NOW), NOW, "invalid"],
		["a token cut short", () => signConfirmToken("jordan@acme.com", SECRET, NOW).slice(0, -3), NOW, "invalid"],
		["garbage", () => "not-a-token-at-all", NOW, "invalid"],
		["an expired token", () => signConfirmToken("jordan@acme.com", SECRET, NOW), NOW + 8 * 86_400_000, "expired"],
	])("creates nothing for %s, and never builds an SES client", async (_name, token, at, kind) => {
		const build = vi.fn(() => fakeSes());
		expect(await confirmSubscription(token(), SETTINGS, build, at)).toEqual({ kind });
		expect(build).not.toHaveBeenCalled();
	});

	it("opts a new address in to releases only, on a valid token", async () => {
		const ses = fakeSes();
		const out = await confirmSubscription(signConfirmToken("jordan@acme.com", SECRET, NOW), SETTINGS, () => ses, NOW);
		expect(out).toEqual({ kind: "subscribed" });
		expect(ses.contacts.get("jordan@acme.com")).toEqual({
			email: "jordan@acme.com",
			unsubscribeAll: false,
			topics: [{ name: RELEASES_TOPIC, status: "OPT_IN" }],
		});
		expect(ses.calls).toEqual(["createContact"]);
	});
});

describe("subscribeContact on an existing contact", () => {
	it("sets releases to OPT_IN and clears unsubscribe-all, keeping other topics and attributes", async () => {
		const ses = fakeSes([
			{
				email: "jordan@acme.com",
				unsubscribeAll: true,
				topics: [
					{ name: "other", status: "OPT_OUT" },
					{ name: RELEASES_TOPIC, status: "OPT_OUT" },
				],
				attributesData: '{"source":"console"}',
			},
		]);
		await subscribeContact(ses, "alethia", "jordan@acme.com");
		const after = ses.contacts.get("jordan@acme.com");
		expect(after?.unsubscribeAll).toBe(false);
		expect(after?.attributesData).toBe('{"source":"console"}');
		expect(after?.topics).toEqual(
			expect.arrayContaining([
				{ name: "other", status: "OPT_OUT" },
				{ name: RELEASES_TOPIC, status: "OPT_IN" },
			]),
		);
		expect(after?.topics).toHaveLength(2);
		expect(ses.calls).toEqual(["createContact", "getContact", "updateContact"]);
	});
});

describe("settings", () => {
	const full = { ALETHIA_SES_CONTACT_LIST: "alethia", RELEASE_EMAILS_TOKEN_SECRET: "t", ALETHIA_SES_REGION: "eu-central-1" };

	it("is on only when the token secret and a region are set; the contact list defaults to alethia", () => {
		expect(releaseEmailSettings(full)).toEqual({
			contactList: "alethia",
			tokenSecret: "t",
			siteUrl: "https://alethialabs.io",
			ses: { region: "eu-central-1" },
		});
		for (const missing of ["RELEASE_EMAILS_TOKEN_SECRET", "ALETHIA_SES_REGION"]) {
			expect(releaseEmailSettings({ ...full, [missing]: " " })).toBeNull();
		}
		expect(releaseEmailSettings({ ...full, ALETHIA_SES_CONTACT_LIST: "" })?.contactList).toBe("alethia");
	});

	it("uses the site's SES sender key when both halves are set", () => {
		const s = releaseEmailSettings({ ...full, ALETHIA_SES_ACCESS_KEY_ID: "AKIAEXAMPLE", ALETHIA_SES_SECRET_ACCESS_KEY: "example" });
		expect(s?.ses).toEqual({ region: "eu-central-1", accessKeyId: "AKIAEXAMPLE", secretAccessKey: "example" });
	});

	it("puts the token in the fragment of the confirm page", () => {
		expect(releaseConfirmUrl("https://alethialabs.io/", "abc.def")).toBe("https://alethialabs.io/releases/confirm#token=abc.def");
	});
});
