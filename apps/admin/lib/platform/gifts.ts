// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Staff gift codes: the parts the "New gift" form, the server actions and the tests share without
// Next. The gifts themselves are the console's (alethialabs-io/alethialabs, #7984): it mints the
// code, stores only its hash, and answers on /api/internal/platform/gifts/**. This module is the
// consumer's half of that wire contract: the form's schema, the create body built from it, and the
// parse of every answer.
//
// The console is the authority on every rule restated here (the terms, the 30-day default expiry,
// the 365-day ceiling, the seat cap). A value this side lets through and the console refuses comes
// back as the console's own message.
//
// Imports stay relative: the staff app's vitest runs without the `@/` alias.

import { z } from "zod";
import { CONSOLE_PRO_PLAN_ID, LEGACY_PRO_PLAN_ID, PRO_PLAN_ID } from "./plan-id";

/** The terms a gift may run for, in months, as the console's `GIFT_TERM_MONTHS` declares them. */
export const GIFT_TERMS = ["1", "3", "12"] as const;

/** One term, as the form holds it. */
export type GiftTerm = (typeof GIFT_TERMS)[number];

/** What each term is called on screen. */
export const GIFT_TERM_LABEL: Record<GiftTerm, string> = {
	"1": "1 month",
	"3": "3 months",
	"12": "12 months",
};

/** The one plan a staff gift gives: Pro. Sent to the console as `CONSOLE_PRO_PLAN_ID` (./plan-id). */
export const GIFT_PLAN = PRO_PLAN_ID;

/** What the plan is called on screen. */
export const GIFT_PLAN_LABEL = "Pro";

/** A gift's states, as the console reports them. `expired` is an issued code past its expiry. */
export const GIFT_STATES = ["issued", "redeemed", "revoked", "expired"] as const;

/** One gift state. */
export type GiftState = (typeof GIFT_STATES)[number];

/** How long an unredeemed code stays redeemable when staff pick nothing else (console `CODE_TTL_DAYS`). */
export const DEFAULT_EXPIRY_DAYS = 30;

/**
 * The furthest out the form offers an expiry DAY. The console refuses an expiry more than 365 days
 * after the request (`MAX_CODE_TTL_DAYS`); the form sends the END of the chosen UTC day, so the last
 * day it may offer is 364 days ahead, whose end is still inside 365 days from any moment today.
 */
export const MAX_EXPIRY_DAYS_AHEAD = 364;

/** The console's seat ceiling for a gift. */
export const MAX_GIFT_SEATS = 10_000;

/** Page size for the gift list. */
export const GIFT_PAGE_SIZE = 50;

const DAY_MS = 86_400_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The UTC day `days` after `now`, as YYYY-MM-DD. */
export function utcDayAfter(now: Date, days: number): string {
	return new Date(now.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** The "New gift" form's fields, every one as the form holds it (strings). */
export const giftFormSchema = z.object({
	termMonths: z.enum(GIFT_TERMS),
	/** Blank means no seat limit beyond the plan's own. */
	seats: z
		.string()
		.trim()
		.refine(
			(s) => s === "" || (/^\d+$/.test(s) && Number(s) >= 1 && Number(s) <= MAX_GIFT_SEATS),
			`Seats is blank or a whole number from 1 to ${MAX_GIFT_SEATS}`,
		),
	/** Shown to the person who redeems the code. */
	note: z.string().trim().max(2000, "The note is at most 2000 characters"),
	/** Optional. Sent to the console only when given. */
	recipientEmail: z
		.string()
		.trim()
		.refine((s) => s === "" || z.email().safeParse(s).success, "Enter the recipient's address, or leave it blank"),
	/** The last UTC day the code may be redeemed, YYYY-MM-DD. */
	expiresOn: z.string().regex(DAY, "Pick the day the code expires"),
	/** Recorded in the platform audit trail only; never shown to the recipient. */
	reason: z.string().trim().min(1, "A reason is required").max(2000),
});

/** The form's values. */
export type GiftFormValues = z.infer<typeof giftFormSchema>;

/** The form's starting values at `now`: one month, expiring in 30 days. */
export function giftFormDefaults(now: Date): GiftFormValues {
	return {
		termMonths: "1",
		seats: "",
		note: "",
		recipientEmail: "",
		expiresOn: utcDayAfter(now, DEFAULT_EXPIRY_DAYS),
		reason: "",
	};
}

/**
 * Why an expiry day cannot be sent, or null. The code expires at the END of the chosen UTC day, so
 * today is allowed and the latest is {@link MAX_EXPIRY_DAYS_AHEAD} days ahead.
 */
export function expiryDayRefusal(expiresOn: string, now: Date): string | null {
	if (!DAY.test(expiresOn) || Number.isNaN(Date.parse(`${expiresOn}T00:00:00.000Z`))) {
		return "Pick the day the code expires";
	}
	if (expiresOn < utcDayAfter(now, 0)) return "The code cannot expire in the past";
	if (expiresOn > utcDayAfter(now, MAX_EXPIRY_DAYS_AHEAD)) {
		return `A code may stay open for at most ${MAX_EXPIRY_DAYS_AHEAD + 1} days`;
	}
	return null;
}

/** The body `POST /gifts` takes. */
export interface CreateGiftBody {
	termMonths: 1 | 3 | 12;
	plan: typeof CONSOLE_PRO_PLAN_ID;
	seats: number | null;
	note: string | null;
	expiresAt: string;
	recipientEmail?: string;
}

/** The create body for valid form values. `recipientEmail` is present only when one was given. */
export function toCreateGiftBody(values: GiftFormValues): CreateGiftBody {
	const termMonths = values.termMonths === "12" ? 12 : values.termMonths === "3" ? 3 : 1;
	const body: CreateGiftBody = {
		termMonths,
		plan: CONSOLE_PRO_PLAN_ID,
		seats: values.seats === "" ? null : Number(values.seats),
		note: values.note === "" ? null : values.note,
		expiresAt: `${values.expiresOn}T23:59:59.999Z`,
	};
	if (values.recipientEmail !== "") body.recipientEmail = values.recipientEmail;
	return body;
}

const instant = z.string().datetime({ offset: true });

/**
 * A gift as staff read it. Not strict: a field the console adds later (the recipient, say) must not
 * take the page down. The code is never part of it.
 */
export const giftViewSchema = z.object({
	id: z.string().uuid(),
	/** Pro under either id: a console before alethialabs#7989 answers `team`, after it `pro`. */
	plan: z.enum([PRO_PLAN_ID, LEGACY_PRO_PLAN_ID]).transform(() => GIFT_PLAN),
	termMonths: z.union([z.literal(1), z.literal(3), z.literal(12)]),
	seats: z.number().int().nullable(),
	note: z.string().nullable(),
	state: z.enum(GIFT_STATES),
	expiresAt: instant,
	createdAt: instant,
	createdByEmail: z.string(),
	revokedAt: instant.nullable(),
	revokedByEmail: z.string().nullable(),
	redeemedAt: instant.nullable(),
	redeemedOrgId: z.string().uuid().nullable(),
	creditId: z.string().nullable(),
	/** Present only once the console records a recipient for a gift. */
	recipientEmail: z.string().nullable().optional(),
});

/** One gift. */
export type GiftView = z.infer<typeof giftViewSchema>;

/** `GET /gifts`: a page, newest first, and the cursor for the next one (null at the end). */
export const giftPageSchema = z.object({
	gifts: z.array(giftViewSchema),
	nextBefore: instant.nullable(),
});

/** One page of gifts. */
export type GiftPage = z.infer<typeof giftPageSchema>;

/** `POST /gifts`: the gift and its code, the only time the code is ever returned. */
export const createdGiftSchema = z.object({ gift: giftViewSchema, code: z.string().min(1) });

/** `POST /gifts/:id/revoke` on success. */
export const revokedGiftSchema = z.object({ gift: giftViewSchema });

/**
 * Whether the console recorded the recipient it was sent. The create route answers the gift as it
 * stored it, so a console that does not know `recipientEmail` (it strips unknown fields) answers a
 * gift without one, and the operator is told to send the code themselves.
 */
export function recipientRecorded(gift: GiftView, sent: string | undefined): boolean {
	if (!sent) return false;
	return typeof gift.recipientEmail === "string" && gift.recipientEmail.toLowerCase() === sent.toLowerCase();
}

/** The list filter: a state, or every gift. */
export const giftListFilterSchema = z.object({
	status: z.enum(GIFT_STATES).optional(),
	before: instant.optional(),
});

/** The list filter. */
export type GiftListFilter = z.infer<typeof giftListFilterSchema>;

/** The query string for `GET /gifts`. */
export function giftListQuery(filter: GiftListFilter, limit: number = GIFT_PAGE_SIZE): string {
	const q = new URLSearchParams();
	if (filter.status) q.set("status", filter.status);
	if (filter.before) q.set("before", filter.before);
	q.set("limit", String(limit));
	return q.toString();
}

/** A `?status=` value from the page URL, or undefined for anything that is not a state. */
export function parseStatusParam(value: string | undefined): GiftState | undefined {
	return GIFT_STATES.find((s) => s === value);
}

/** What the console's revoke refusals mean, in words. */
const REVOKE_REFUSAL: Record<string, string> = {
	not_found: "There is no such gift.",
	already_redeemed: "This gift has been redeemed; its plan time belongs to the organization now.",
	already_revoked: "This gift is already revoked.",
	expired: "This gift has expired; there is nothing to revoke.",
};

/** The operator's sentence for a revoke refusal, or the console's text when it is not a known reason. */
export function revokeRefusalMessage(error: string): string {
	return REVOKE_REFUSAL[error] ?? error;
}
