// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The release-email confirmation token (lib/releases/token.ts). What must hold: a token we signed
// round-trips to its address; one altered anywhere, signed with another key, cut short, or minted for
// another purpose is refused; and a genuine one stops working after its 7 days.

import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CONFIRM_TOKEN_TTL_SECONDS, signConfirmToken, verifyConfirmToken } from "../lib/releases/token";

const SECRET = "a".repeat(64);
const OTHER = "b".repeat(64);
const NOW = Date.UTC(2026, 11, 3, 12, 0, 0);

describe("release-email confirmation token", () => {
	it("verifies a token it signed, and names the address", () => {
		const token = signConfirmToken("jordan@acme.com", SECRET, NOW);
		expect(verifyConfirmToken(token, SECRET, NOW)).toEqual({ kind: "valid", email: "jordan@acme.com" });
	});

	it("still works one second before it expires, and not at expiry", () => {
		const token = signConfirmToken("jordan@acme.com", SECRET, NOW);
		const expiry = NOW + CONFIRM_TOKEN_TTL_SECONDS * 1000;
		expect(verifyConfirmToken(token, SECRET, expiry - 1000).kind).toBe("valid");
		expect(verifyConfirmToken(token, SECRET, expiry)).toEqual({ kind: "expired" });
	});

	it("refuses a token signed with another key", () => {
		const token = signConfirmToken("jordan@acme.com", OTHER, NOW);
		expect(verifyConfirmToken(token, SECRET, NOW)).toEqual({ kind: "invalid" });
	});

	it("refuses a payload swapped for another address under the old signature", () => {
		const token = signConfirmToken("jordan@acme.com", SECRET, NOW);
		const [, sig] = token.split(".");
		const forged = Buffer.from(JSON.stringify({ p: "release-emails", e: "victim@acme.com", x: NOW / 1000 + 100 })).toString("base64url");
		expect(verifyConfirmToken(`${forged}.${sig}`, SECRET, NOW)).toEqual({ kind: "invalid" });
	});

	it("refuses a token cut short, empty, or with extra parts", () => {
		const token = signConfirmToken("jordan@acme.com", SECRET, NOW);
		expect(verifyConfirmToken(token.slice(0, -4), SECRET, NOW)).toEqual({ kind: "invalid" });
		expect(verifyConfirmToken("", SECRET, NOW)).toEqual({ kind: "invalid" });
		expect(verifyConfirmToken(`${token}.x`, SECRET, NOW)).toEqual({ kind: "invalid" });
		expect(verifyConfirmToken("not a token", SECRET, NOW)).toEqual({ kind: "invalid" });
	});

	it("refuses a correctly signed token minted for another purpose", () => {
		const payload = Buffer.from(JSON.stringify({ p: "contact-sales", e: "jordan@acme.com", x: NOW / 1000 + 100 })).toString("base64url");
		const sig = createHmac("sha256", SECRET).update(payload).digest("base64url");
		expect(verifyConfirmToken(`${payload}.${sig}`, SECRET, NOW)).toEqual({ kind: "invalid" });
	});

	it("will not sign or verify with a short secret", () => {
		expect(() => signConfirmToken("jordan@acme.com", "short", NOW)).toThrow(/at least/);
		expect(() => verifyConfirmToken("a.b", "short", NOW)).toThrow(/at least/);
	});
});
