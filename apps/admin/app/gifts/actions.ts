"use server";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Staff gift codes: create one (its code shown once), revoke an unredeemed one, and page the list.
//
// Every act: assertPlatformAdmin() (the act-capable allowlist, not the read-only support one) →
// withPlatformAudit (a committed attempt row with the required reason, then a result row) → the
// console's platform route, which takes the acting staff member from the forwarded Access token and
// writes its own `plan_credit_event` row in the same transaction as the act. Nothing here writes a
// gift table: the console owns them, and the code is minted and hashed there.
//
// WHAT THE AUDIT ROWS CARRY. `platform_audit` is write-once, so it is never given the code (a bearer
// credential for plan time) or the recipient's address — only the plan, the term and the seats, and
// the gift id in the reason of a revoke.

import { env } from "next-runtime-env";
import { revalidatePath } from "next/cache";
import { getStaff, assertPlatformAdmin } from "@/lib/auth/staff";
import { withPlatformAudit } from "@/lib/platform/audit";
import { createGift, listGifts, revokeGift } from "@/lib/platform/console-client";
import {
	createdGiftSchema,
	expiryDayRefusal,
	GIFT_PLAN,
	type GiftPage,
	type GiftView,
	giftFormSchema,
	giftListFilterSchema,
	giftListQuery,
	giftPageSchema,
	recipientRecorded,
	revokedGiftSchema,
	revokeRefusalMessage,
	toCreateGiftBody,
} from "@/lib/platform/gifts";
import { z } from "zod";

/** What creating a gift answers. `code` is present once, on success, and never again. */
export interface CreateGiftResult {
	ok: boolean;
	error?: string;
	gift?: GiftView;
	code?: string;
	/** The console's landing page for the code, when the console's public URL is configured. */
	redeemUrl?: string;
	/** The recipient address the operator gave, if any. */
	recipientEmail?: string;
	/** Whether the console recorded that recipient. False means: send the code yourself. */
	recipientRecorded?: boolean;
}

/** What revoking a gift answers. */
export interface RevokeGiftResult {
	ok: boolean;
	error?: string;
}

/** What loading another page answers. */
export interface GiftPageResult {
	ok: boolean;
	error?: string;
	page?: GiftPage;
}

const revokeSchema = z.object({
	giftId: z.string().uuid(),
	reason: z.string().trim().min(1, "A reason is required").max(2000),
});

/** The first validation message, as the operator should read it. */
function firstIssue(error: z.ZodError): string {
	return error.issues[0]?.message ?? "Invalid input";
}

/** The console's public gift landing for `code`, or undefined when no public console URL is set. */
function redeemUrlFor(code: string): string | undefined {
	const base = (env("NEXT_PUBLIC_CONSOLE_URL") || "").replace(/\/$/, "");
	return base.startsWith("https://") ? `${base}/gift/${encodeURIComponent(code)}` : undefined;
}

/**
 * Creates a Pro gift and answers its code, which the console returns this once. The audit row names
 * the plan, term and seats; the code and the recipient's address are never written to it.
 */
export async function createGiftAction(form: unknown): Promise<CreateGiftResult> {
	const staff = await assertPlatformAdmin();
	const parsed = giftFormSchema.safeParse(form);
	if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
	const refusal = expiryDayRefusal(parsed.data.expiresOn, new Date());
	if (refusal) return { ok: false, error: refusal };
	const body = toCreateGiftBody(parsed.data);

	try {
		const created = await withPlatformAudit(
			staff.email,
			"create_gift",
			null,
			`[gift] ${parsed.data.reason}`,
			{ plan: GIFT_PLAN, termMonths: body.termMonths, seats: body.seats },
			async () => createdGiftSchema.parse(await createGift(body)),
		);
		revalidatePath("/gifts");
		return {
			ok: true,
			gift: created.gift,
			code: created.code,
			redeemUrl: redeemUrlFor(created.code),
			recipientEmail: body.recipientEmail,
			recipientRecorded: recipientRecorded(created.gift, body.recipientEmail),
		};
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : "Could not create the gift" };
	}
}

/** Revokes an unredeemed, unexpired gift. A redeemed one cannot be: its plan time is the org's. */
export async function revokeGiftAction(form: unknown): Promise<RevokeGiftResult> {
	const staff = await assertPlatformAdmin();
	const parsed = revokeSchema.safeParse(form);
	if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
	const { giftId, reason } = parsed.data;

	try {
		await withPlatformAudit(
			staff.email,
			"revoke_gift",
			null,
			`[gift ${giftId}] ${reason}`,
			{ plan: GIFT_PLAN },
			async () => revokedGiftSchema.parse(await revokeGift(giftId)),
		);
	} catch (err) {
		return { ok: false, error: err instanceof Error ? revokeRefusalMessage(err.message) : "Could not revoke the gift" };
	}
	revalidatePath("/gifts");
	return { ok: true };
}

/** The next page of gifts after `before`, under the same status filter. A read: any staff member. */
export async function loadGiftPageAction(filter: unknown): Promise<GiftPageResult> {
	const staff = await getStaff();
	if (!staff) return { ok: false, error: "Not authorized." };
	const parsed = giftListFilterSchema.safeParse(filter);
	if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
	try {
		return { ok: true, page: giftPageSchema.parse(await listGifts(giftListQuery(parsed.data))) };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : "Could not load more gifts" };
	}
}
