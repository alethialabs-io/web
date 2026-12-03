// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Sending a release email through SES (lib/releases/send.ts, lib/releases/tag-guard.ts,
// lib/releases/ses.ts), against fakes. These are the rules that protect the SES account's production
// access: at most 2 messages a second; the run stops at the first SES error that is not about one
// recipient; review mode takes only up to three @alethialabs.io addresses; an oversized list is refused
// before any message; and the once-only tag refuses a second send of the same release.

import { MessageRejected, SendingPausedException, TooManyRequestsException } from "@aws-sdk/client-sesv2";
import { describe, expect, it, vi } from "vitest";
import {
	collectOptedIn,
	MIN_SEND_INTERVAL_MS,
	RELEASES_FROM,
	reviewRecipientsSchema,
	SendStoppedError,
	sendToRecipients,
	TooManyRecipientsError,
	type SendClock,
} from "../lib/releases/send";
import { createReleaseSes, RecipientRejectedError, type ReleaseSes } from "../lib/releases/ses";
import { AlreadyEmailedError, claimReleaseTag } from "../lib/releases/tag-guard";
import { fakeSes } from "./release-fake-ses";

const EMAIL = { subject: "Alethia 1.0 Early Access 3 — Title", html: "<p>hi {{amazonSESUnsubscribeUrl}}</p>", text: "hi" };
const LIST = { configurationSet: "alethia-releases", listManagement: { contactList: "alethia", topic: "releases" } };
const META = { $metadata: {} };

/** A fake clock: `sleep` moves time on instead of waiting. Records when each send happened. */
function fakeClock(): SendClock & { t: number } {
	const clock = {
		t: 1_000_000,
		now: () => clock.t,
		sleep: async (ms: number) => {
			clock.t += ms;
		},
	};
	return clock;
}

/** `n` distinct addresses. */
const people = (n: number) => Array.from({ length: n }, (_, i) => `person${i}@example.com`);

describe("the throttle", () => {
	it("never sends two messages less than 500 ms apart (2 per second)", async () => {
		const clock = fakeClock();
		const times: number[] = [];
		const ses = fakeSes([], () => times.push(clock.t));
		const report = await sendToRecipients(ses, people(6), EMAIL, LIST, clock);
		expect(report).toEqual({ sent: 6, rejected: 0 });
		for (let i = 1; i < times.length; i++) expect((times[i] ?? 0) - (times[i - 1] ?? 0)).toBeGreaterThanOrEqual(MIN_SEND_INTERVAL_MS);
		expect(MIN_SEND_INTERVAL_MS).toBeGreaterThanOrEqual(500);
	});

	it("sends from releases@alethialabs.io through the configuration set and the contact list", async () => {
		const ses = fakeSes();
		await sendToRecipients(ses, people(1), EMAIL, LIST, fakeClock());
		expect(ses.sent[0]).toMatchObject({
			from: RELEASES_FROM,
			configurationSet: "alethia-releases",
			listManagement: { contactList: "alethia", topic: "releases" },
		});
		expect(RELEASES_FROM).toBe("Alethia <releases@alethialabs.io>");
	});
});

describe("stopping", () => {
	it("skips a recipient SES rejected, and goes on", async () => {
		let attempts = 0;
		const ses = fakeSes([], () => {
			attempts++;
			if (attempts === 2) throw new RecipientRejectedError();
		});
		const report = await sendToRecipients(ses, people(4), EMAIL, LIST, fakeClock());
		expect(report.rejected).toBe(1);
		expect(report.sent).toBe(3);
	});

	it("stops the whole run at the first error that is not about one recipient", async () => {
		let attempts = 0;
		const ses = fakeSes([], () => {
			attempts++;
			if (attempts === 3) throw new TooManyRequestsException({ message: "slow down", ...META });
		});
		const run = sendToRecipients(ses, people(10), EMAIL, LIST, fakeClock());
		await expect(run).rejects.toBeInstanceOf(SendStoppedError);
		await run.catch((err: unknown) => {
			expect(err).toMatchObject({ sent: 2, rejected: 0 });
			expect(String(err)).not.toContain("@");
		});
		expect(attempts).toBe(3);
	});

	it("maps SES's own answers: MessageRejected is per recipient, a paused account stops the run", async () => {
		const answers: unknown[] = [new MessageRejected({ message: "rejected", ...META }), new SendingPausedException({ message: "paused", ...META })];
		const client = { send: vi.fn(async () => Promise.reject(answers.shift())) };
		const ses: ReleaseSes = createReleaseSes(client);
		const run = sendToRecipients(ses, people(5), EMAIL, LIST, fakeClock());
		await expect(run).rejects.toBeInstanceOf(SendStoppedError);
		expect(client.send).toHaveBeenCalledTimes(2);
	});
});

describe("review mode's allow-list", () => {
	it("takes one to three @alethialabs.io addresses", () => {
		expect(reviewRecipientsSchema.parse("Ada@AlethiaLabs.io, bo@alethialabs.io")).toEqual(["ada@alethialabs.io", "bo@alethialabs.io"]);
	});

	it.each([
		["", "at least one"],
		["someone@gmail.com", "@alethialabs.io"],
		["a@alethialabs.io b@alethialabs.io c@alethialabs.io d@alethialabs.io", "at most 3"],
		["a@alethialabs.io.evil.com", "@alethialabs.io"],
		["not-an-address", "not an email"],
	])("refuses %j", (raw, message) => {
		const parsed = reviewRecipientsSchema.safeParse(raw);
		expect(parsed.success).toBe(false);
		expect(parsed.error?.issues.map((i) => i.message).join(" ")).toContain(message);
	});
});

describe("the list", () => {
	it("follows every page", async () => {
		const ses = fakeSes();
		vi.mocked(ses.listOptedIn)
			.mockResolvedValueOnce({ emails: ["a@x.com", "b@x.com"], nextToken: "p2" })
			.mockResolvedValueOnce({ emails: ["c@x.com"] });
		expect(await collectOptedIn(ses, "alethia", "releases", 500)).toEqual(["a@x.com", "b@x.com", "c@x.com"]);
	});

	it("refuses a list longer than max_recipients before any message", async () => {
		const ses = fakeSes();
		vi.mocked(ses.listOptedIn).mockResolvedValueOnce({ emails: people(4) });
		await expect(collectOptedIn(ses, "alethia", "releases", 3)).rejects.toBeInstanceOf(TooManyRecipientsError);
		expect(ses.sent).toHaveLength(0);
	});

	it("asks SES for the contacts opted in to the topic, and drops anyone who unsubscribed from everything", async () => {
		const client = {
			send: vi.fn(async (command: object) => {
				expect(Reflect.get(command, "input")).toMatchObject({
					ContactListName: "alethia",
					Filter: { FilteredStatus: "OPT_IN", TopicFilter: { TopicName: "releases" } },
				});
				return { Contacts: [{ EmailAddress: "in@x.com", UnsubscribeAll: false }, { EmailAddress: "out@x.com", UnsubscribeAll: true }] };
			}),
		};
		expect(await createReleaseSes(client).listOptedIn("alethia", "releases")).toEqual({ emails: ["in@x.com"] });
	});
});

describe("the once-only tag", () => {
	const claim = { version: "1.0.0-beta.1", repository: "alethialabs-io/web", sha: "a".repeat(40), token: "ghs_test" };

	it("creates refs/tags/release-email/<version> at the run's commit", async () => {
		const fetchStub = vi.fn<typeof fetch>(async () => new Response("{}", { status: 201 }));
		expect(await claimReleaseTag(claim, fetchStub)).toBe("release-email/1.0.0-beta.1");
		const [url, init] = fetchStub.mock.calls[0] ?? [];
		expect(String(url)).toBe("https://api.github.com/repos/alethialabs-io/web/git/refs");
		expect(JSON.parse(String(init?.body))).toEqual({ ref: "refs/tags/release-email/1.0.0-beta.1", sha: "a".repeat(40) });
	});

	it("refuses the run when the tag already exists (422)", async () => {
		const fetchStub = vi.fn<typeof fetch>(async () => new Response("{}", { status: 422 }));
		await expect(claimReleaseTag(claim, fetchStub)).rejects.toBeInstanceOf(AlreadyEmailedError);
	});

	it("refuses on any other answer, and on a malformed repository or sha", async () => {
		const fetchStub = vi.fn<typeof fetch>(async () => new Response("{}", { status: 403 }));
		await expect(claimReleaseTag(claim, fetchStub)).rejects.toThrow(/403/);
		await expect(claimReleaseTag({ ...claim, sha: "main" }, fetchStub)).rejects.toThrow(/sha/);
		await expect(claimReleaseTag({ ...claim, repository: "x" }, fetchStub)).rejects.toThrow(/owner\/repo/);
	});
});
