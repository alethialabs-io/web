// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The double-opt-in token in a release-email confirmation link. Stateless, because public subscribers
// are kept only in the SES contact list: the token itself says which address asked and until when, and an HMAC over
// that says we wrote it. Nothing is stored until the person opens the link.
//
//   <payload>.<signature>     both base64url
//   payload   = JSON { p: "release-emails", e: <address>, x: <expiry, unix seconds> }
//   signature = HMAC-SHA256(RELEASE_EMAILS_TOKEN_SECRET, payload)
//
// `p` binds the token to this one purpose, so a token minted with the same key for anything else
// cannot confirm a subscription. A token can be used more than once within its 7 days; confirming
// again only says "already subscribed", which is harmless.

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/** How long a confirmation link works. */
export const CONFIRM_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

/** The purpose every token names. */
const PURPOSE = "release-emails";

/** The shortest secret accepted: 32 bytes of hex or base64 is longer than this. */
export const MIN_SECRET_LENGTH = 32;

const payloadSchema = z.object({ p: z.literal(PURPOSE), e: z.string().min(3).max(320), x: z.number().int().positive() });

/** What checking a token came to. */
export type TokenCheck = { kind: "valid"; email: string } | { kind: "expired" } | { kind: "invalid" };

/** Encodes bytes as base64url, without padding. */
function b64url(bytes: Buffer): string {
	return bytes.toString("base64url");
}

/** The signature over `payload` with `secret`. */
function signature(payload: string, secret: string): Buffer {
	return createHmac("sha256", secret).update(payload).digest();
}

/** Throws unless `secret` is long enough to sign with. */
function assertSecret(secret: string): void {
	if (secret.length < MIN_SECRET_LENGTH) throw new Error(`the token secret must be at least ${MIN_SECRET_LENGTH} characters`);
}

/** A confirmation token for `email`, valid for {@link CONFIRM_TOKEN_TTL_SECONDS} from `now` (ms). */
export function signConfirmToken(email: string, secret: string, now: number = Date.now()): string {
	assertSecret(secret);
	const expiry = Math.floor(now / 1000) + CONFIRM_TOKEN_TTL_SECONDS;
	const payload = b64url(Buffer.from(JSON.stringify({ p: PURPOSE, e: email, x: expiry }), "utf8"));
	return `${payload}.${b64url(signature(payload, secret))}`;
}

/**
 * Checks a token: the signature first, in constant time, and only then what it says. A token that was
 * altered, cut short, or signed with another key is `invalid`; a genuine one past its expiry is `expired`.
 */
export function verifyConfirmToken(token: string, secret: string, now: number = Date.now()): TokenCheck {
	assertSecret(secret);
	const parts = token.trim().split(".");
	if (parts.length !== 2) return { kind: "invalid" };
	const [payload, sig] = parts;
	if (!payload || !sig || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(sig)) return { kind: "invalid" };
	const expected = signature(payload, secret);
	const given = Buffer.from(sig, "base64url");
	if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { kind: "invalid" };
	let decoded: unknown;
	try {
		decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
	} catch {
		return { kind: "invalid" };
	}
	const parsed = payloadSchema.safeParse(decoded);
	if (!parsed.success) return { kind: "invalid" };
	if (Math.floor(now / 1000) >= parsed.data.x) return { kind: "expired" };
	return { kind: "valid", email: parsed.data.e };
}
