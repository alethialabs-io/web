// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The duplicate-send guard (lib/releases/broadcast.ts) and the Resend calls under it
// (lib/releases/resend.ts). What must hold: a release is emailed once. A broadcast that is not a
// draft is never created again, changed, or sent; a reviewed draft is sent as it is; and the lookup
// follows every page of broadcasts, so an old one on page two still counts.

import { describe, expect, it, vi } from "vitest";
import { AlreadySentError, planBroadcast, publishReleaseBroadcast } from "../lib/releases/broadcast";
import type { RenderedReleaseEmail } from "../lib/releases/release-email";
import { createResendClient, ResendError, type ResendBroadcast, type ResendClient } from "../lib/releases/resend";

const NAME = "alethia-release-0.3";
const EMAIL: RenderedReleaseEmail = { name: NAME, subject: "Alethia 0.3 — Title", html: "<p>hi</p>", text: "hi" };
const SETTINGS = { segmentId: "seg_1", from: "Alethia <releases@example.com>" };

/** A Resend client holding `broadcasts`, every method a spy. */
function fakeClient(broadcasts: ResendBroadcast[]): ResendClient {
	return {
		getContact: vi.fn(async () => null),
		createContact: vi.fn(async () => undefined),
		setUnsubscribed: vi.fn(async () => undefined),
		addToSegment: vi.fn(async () => undefined),
		listBroadcasts: vi.fn(async () => broadcasts),
		createBroadcast: vi.fn(async () => "b_new"),
		updateBroadcast: vi.fn(async () => undefined),
		sendBroadcast: vi.fn(async () => undefined),
	};
}

describe("planBroadcast", () => {
	it("creates a draft, or sends at once, when the release has no broadcast", () => {
		expect(planBroadcast([{ id: "x", name: "alethia-release-0.2", status: "sent" }], NAME, false)).toEqual({ kind: "create", send: false });
		expect(planBroadcast([], NAME, true)).toEqual({ kind: "create", send: true });
	});

	it("refreshes a draft, and sends the reviewed draft as it is", () => {
		const draft = [{ id: "b_1", name: NAME, status: "draft" }];
		expect(planBroadcast(draft, NAME, false)).toEqual({ kind: "update_draft", id: "b_1" });
		expect(planBroadcast(draft, NAME, true)).toEqual({ kind: "send_draft", id: "b_1" });
	});

	it.each(["sent", "sending", "queued", "scheduled", "cancelled"])("refuses a release whose broadcast is %s", (status) => {
		const plan = planBroadcast([{ id: "b_1", name: NAME, status }], NAME, true);
		expect(plan.kind).toBe("refuse");
		expect(planBroadcast([{ id: "b_1", name: NAME, status }], NAME, false).kind).toBe("refuse");
	});

	it("refuses when two broadcasts share the release's name", () => {
		const plan = planBroadcast(
			[
				{ id: "b_1", name: NAME, status: "draft" },
				{ id: "b_2", name: NAME, status: "draft" },
			],
			NAME,
			true,
		);
		expect(plan.kind).toBe("refuse");
	});
});

describe("publishReleaseBroadcast", () => {
	it("creates a draft with the rendered email, sending nothing", async () => {
		const client = fakeClient([]);
		await expect(publishReleaseBroadcast(client, EMAIL, SETTINGS, false)).resolves.toEqual({ kind: "drafted", id: "b_new" });
		expect(client.createBroadcast).toHaveBeenCalledWith(
			{ segmentId: "seg_1", from: SETTINGS.from, subject: EMAIL.subject, html: EMAIL.html, text: EMAIL.text, name: NAME },
			false,
		);
		expect(client.sendBroadcast).not.toHaveBeenCalled();
	});

	it("sends the existing draft without rewriting it", async () => {
		const client = fakeClient([{ id: "b_1", name: NAME, status: "draft" }]);
		await expect(publishReleaseBroadcast(client, EMAIL, SETTINGS, true)).resolves.toEqual({ kind: "sent", id: "b_1" });
		expect(client.sendBroadcast).toHaveBeenCalledWith("b_1");
		expect(client.updateBroadcast).not.toHaveBeenCalled();
		expect(client.createBroadcast).not.toHaveBeenCalled();
	});

	it("touches nothing for a release already sent", async () => {
		const client = fakeClient([{ id: "b_1", name: NAME, status: "sent" }]);
		await expect(publishReleaseBroadcast(client, EMAIL, SETTINGS, true)).rejects.toBeInstanceOf(AlreadySentError);
		expect(client.createBroadcast).not.toHaveBeenCalled();
		expect(client.updateBroadcast).not.toHaveBeenCalled();
		expect(client.sendBroadcast).not.toHaveBeenCalled();
	});
});

describe("the Resend client", () => {
	/** A fetch stub answering each call with the next body in `answers`. */
	function answering(...answers: { status: number; body: unknown }[]) {
		let i = 0;
		return vi.fn<typeof fetch>(async () => {
			const a = answers[i++] ?? { status: 500, body: { message: "no more answers" } };
			return new Response(JSON.stringify(a.body), { status: a.status, headers: { "content-type": "application/json" } });
		});
	}

	it("follows every page of broadcasts", async () => {
		const fetchStub = answering(
			{ status: 200, body: { object: "list", has_more: true, data: [{ id: "b_1", name: "alethia-release-0.1", status: "sent" }] } },
			{ status: 200, body: { object: "list", has_more: false, data: [{ id: "b_2", name: NAME, status: "sent" }] } },
		);
		const client = createResendClient("re_test", fetchStub);
		const all = await client.listBroadcasts();
		expect(all.map((b) => b.id)).toEqual(["b_1", "b_2"]);
		expect(String(fetchStub.mock.calls[1]?.[0])).toBe("https://api.resend.com/broadcasts?limit=100&after=b_1");
		expect(planBroadcast(all, NAME, true).kind).toBe("refuse");
	});

	it("answers null for a contact Resend does not have, and throws on any other refusal", async () => {
		const client = createResendClient("re_test", answering({ status: 404, body: { message: "Contact not found" } }, { status: 401, body: { message: "API key is invalid" } }));
		await expect(client.getContact("jordan@acme.com")).resolves.toBeNull();
		await expect(client.getContact("jordan@acme.com")).rejects.toBeInstanceOf(ResendError);
	});

	it("addresses a contact by its encoded email, and sends the key only in the header", async () => {
		const fetchStub = answering({ status: 200, body: { object: "contact", id: "c_1" } });
		await createResendClient("re_test", fetchStub).addToSegment("jordan+x@acme.com", "seg_1");
		const [url, init] = fetchStub.mock.calls[0] ?? [];
		expect(String(url)).toBe("https://api.resend.com/contacts/jordan%2Bx%40acme.com/segments/seg_1");
		expect(init?.method).toBe("POST");
		expect(new Headers(init?.headers).get("authorization")).toBe("Bearer re_test");
	});

	it("creates a contact subscribed, inside the segment", async () => {
		const fetchStub = answering({ status: 201, body: { object: "contact", id: "c_1" } });
		await createResendClient("re_test", fetchStub).createContact("jordan@acme.com", "seg_1");
		const init = fetchStub.mock.calls[0]?.[1];
		expect(JSON.parse(String(init?.body))).toEqual({ email: "jordan@acme.com", unsubscribed: false, segments: [{ id: "seg_1" }] });
	});
});
