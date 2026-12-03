"use server";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { headers } from "next/headers";
import { sendReleaseConfirmEmail } from "@/lib/email/release-confirm-email";
import { checkRateLimit } from "@/lib/rate-limit";
import { createResendClient } from "@/lib/releases/resend";
import {
	releaseConfirmTokenSchema,
	releaseConfirmUrl,
	releaseEmailSettings,
	normalizeEmail,
	releaseSubscribeSchema,
	subscribeContact,
	type ReleaseConfirmOutcome,
	type ReleaseSubscribeResult,
} from "@/lib/releases/subscribe";
import { signConfirmToken, verifyConfirmToken } from "@/lib/releases/token";

/** Sign-ups accepted per client IP in {@link HOUR_MS}. */
const IP_LIMIT = 5;
/** Confirmation emails sent to one address in {@link DAY_MS}, so the box cannot be used to flood an inbox. */
const ADDRESS_LIMIT = 3;
/** Confirm attempts accepted per client IP in {@link HOUR_MS}. */
const CONFIRM_LIMIT = 20;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** The generic failure line, which points at nothing a bot could use. */
const UNAVAILABLE = "Sign-ups are not working right now. Try again later.";

/** Best-effort client IP from the proxy headers, falling back to a shared key. */
async function clientIp(): Promise<string> {
	const h = await headers();
	const forwarded = h.get("x-forwarded-for");
	if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
	return h.get("x-real-ip") ?? "unknown";
}

/**
 * The release-email box's submit (public, unauthenticated). Checks the address, drops bots by the
 * honeypot, rate-limits per network and per address, and emails a confirmation link. It stores
 * nothing and asks Resend nothing: the address reaches the list only when the link is opened.
 *
 * It answers `{ ok: true }` for a bot, for an address already on the list, and for an address that
 * hit its daily limit alike, so the answer never says who is subscribed. It returns failures instead
 * of throwing, because a production build replaces a thrown message with a generic digest.
 */
export async function requestReleaseEmails(input: unknown): Promise<ReleaseSubscribeResult> {
	const parsed = releaseSubscribeSchema.safeParse(input);
	if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
	if (parsed.data.website && parsed.data.website.trim().length > 0) return { ok: true };

	const settings = releaseEmailSettings(process.env);
	if (!settings) return { ok: false, error: UNAVAILABLE };

	const ip = await clientIp();
	if (!checkRateLimit(`releases:ip:${ip}`, IP_LIMIT, HOUR_MS).ok) {
		return { ok: false, error: "That is a lot of sign-ups from your network. Try again in an hour." };
	}
	const email = normalizeEmail(parsed.data.email);
	if (!checkRateLimit(`releases:address:${email}`, ADDRESS_LIMIT, DAY_MS).ok) return { ok: true };

	try {
		const token = signConfirmToken(email, settings.tokenSecret);
		await sendReleaseConfirmEmail(email, releaseConfirmUrl(settings.siteUrl, token));
	} catch {
		console.error("[releases] could not send a confirmation email; address omitted");
		return { ok: false, error: UNAVAILABLE };
	}
	return { ok: true };
}

/**
 * The confirm page's call (public): checks the emailed token and, when it is genuine and in date, puts
 * its address on the release list in Resend. Rate-limited per network, because a token is the only
 * thing it takes.
 */
export async function confirmReleaseEmails(token: unknown): Promise<ReleaseConfirmOutcome> {
	const parsed = releaseConfirmTokenSchema.safeParse(token);
	if (!parsed.success) return { kind: "invalid" };

	const settings = releaseEmailSettings(process.env);
	if (!settings) return { kind: "unavailable" };

	const ip = await clientIp();
	if (!checkRateLimit(`releases:confirm:${ip}`, CONFIRM_LIMIT, HOUR_MS).ok) return { kind: "rate_limited" };

	const check = verifyConfirmToken(parsed.data, settings.tokenSecret);
	if (check.kind !== "valid") return check;

	try {
		await subscribeContact(createResendClient(settings.apiKey), settings.segmentId, check.email);
	} catch {
		console.error("[releases] could not add a confirmed address to the release list; address omitted");
		return { kind: "unavailable" };
	}
	return { kind: "subscribed" };
}
