// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// What the release-email workflow does with one release, and the guard that keeps a release from
// reaching anyone twice. Each release has ONE broadcast, found by its name (releaseBroadcastName):
//
//   no broadcast yet       send=false  create a draft, for a person to review in Resend
//                          send=true   create it and send it at once
//   a draft                send=false  replace the draft's content with this render
//                          send=true   send THAT draft, unchanged: it is the one that was reviewed
//   anything but a draft   refuse: it was sent, is sending, is scheduled, or was cancelled part-way
//
// The decision is a pure function (planBroadcast) so the guard is tested without a network.

import type { RenderedReleaseEmail } from "./release-email";
import type { BroadcastContent, ResendBroadcast, ResendClient } from "./resend";

/** What the workflow will do. */
export type BroadcastPlan =
	| { kind: "create"; send: boolean }
	| { kind: "update_draft"; id: string }
	| { kind: "send_draft"; id: string }
	| { kind: "refuse"; reason: string };

/** What the workflow did, for its log. */
export type BroadcastResult =
	| { kind: "drafted"; id: string }
	| { kind: "updated"; id: string }
	| { kind: "sent"; id: string };

/** Decides what to do for the broadcast named `name`, given every broadcast in the account. */
export function planBroadcast(existing: readonly ResendBroadcast[], name: string, send: boolean): BroadcastPlan {
	const mine = existing.filter((b) => b.name === name);
	if (mine.length > 1) {
		return {
			kind: "refuse",
			reason: `${mine.length} broadcasts are named ${name} (${mine.map((b) => `${b.id}: ${b.status}`).join(", ")}). Keep one and delete the rest in Resend, then run this again.`,
		};
	}
	const found = mine[0];
	if (!found) return { kind: "create", send };
	if (found.status !== "draft") {
		return {
			kind: "refuse",
			reason: `broadcast ${name} (${found.id}) is already ${found.status}. A release is emailed once; nothing was created or sent.`,
		};
	}
	return send ? { kind: "send_draft", id: found.id } : { kind: "update_draft", id: found.id };
}

/** The sending settings the workflow reads from the vault. */
export interface BroadcastSettings {
	segmentId: string;
	from: string;
	replyTo?: string;
}

/** The broadcast's content for a rendered email. */
export function broadcastContent(email: RenderedReleaseEmail, settings: BroadcastSettings): BroadcastContent {
	return {
		segmentId: settings.segmentId,
		from: settings.from,
		subject: email.subject,
		html: email.html,
		text: email.text,
		name: email.name,
		...(settings.replyTo ? { replyTo: settings.replyTo } : {}),
	};
}

/** A release that may not be emailed again. */
export class AlreadySentError extends Error {
	/** Wraps the plan's reason. */
	constructor(reason: string) {
		super(reason);
		this.name = "AlreadySentError";
	}
}

/**
 * Looks the release's broadcast up, then drafts, updates, or sends it as {@link planBroadcast} decides.
 * Throws {@link AlreadySentError} rather than touch a broadcast that is not a draft.
 */
export async function publishReleaseBroadcast(
	client: ResendClient,
	email: RenderedReleaseEmail,
	settings: BroadcastSettings,
	send: boolean,
): Promise<BroadcastResult> {
	const plan = planBroadcast(await client.listBroadcasts(), email.name, send);
	const content = broadcastContent(email, settings);
	switch (plan.kind) {
		case "refuse":
			throw new AlreadySentError(plan.reason);
		case "create": {
			const id = await client.createBroadcast(content, plan.send);
			return plan.send ? { kind: "sent", id } : { kind: "drafted", id };
		}
		case "update_draft":
			await client.updateBroadcast(plan.id, content);
			return { kind: "updated", id: plan.id };
		case "send_draft":
			await client.sendBroadcast(plan.id);
			return { kind: "sent", id: plan.id };
	}
}
