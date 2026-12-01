// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The Pro plan's internal id, across the rename of alethialabs-io/alethialabs#7989 (PR #8325).
//
// Until #7989 the plan sold as Pro had the internal id `team`. The console's migration 0194 renames
// the `billing_plan` enum value and rewrites every stored copy to `pro` — but this app deploys on its
// own schedule, so for a window the database it reads may hold either id. Two rules follow:
//
//   - READ both. Every plan value this app takes from the database or from a console answer goes
//     through `normalizePlanId`, so a stored `team` and a stored `pro` both mean Pro here and no
//     branch can mistake one for an AI tier or an unknown plan.
//   - WRITE the id the deployed console accepts. `CONSOLE_PRO_PLAN_ID` is what this app sends for
//     Pro on the console's platform routes (set-plan, gifts). The console that carries #8325 accepts
//     BOTH ids for one release (its lib/billing/legacy-plan-id.ts); the console before it accepts only
//     `team`. So `team` is right on both sides of the console deploy. Flip it to `pro` once the
//     public promotion carrying #8325 is on production, and before the console drops the alias
//     (alethialabs-io/alethialabs#8323).
//
// Imports stay relative: the staff app's vitest runs without the `@/` alias.

/** The Pro plan's id, as this app speaks of it. */
export const PRO_PLAN_ID = "pro";

/** The id the Pro plan carried before alethialabs#7989. A stored row may still hold it. */
export const LEGACY_PRO_PLAN_ID = "team";

/**
 * The id this app SENDS to the console for Pro. `team` while production may still run a console
 * that predates #8325; see the header for when it becomes `pro`.
 */
export const CONSOLE_PRO_PLAN_ID: typeof LEGACY_PRO_PLAN_ID | typeof PRO_PLAN_ID = LEGACY_PRO_PLAN_ID;

/** Maps the legacy Pro id to `pro`; every other value is returned as it is. */
export function normalizePlanId(value: string): string {
	return value === LEGACY_PRO_PLAN_ID ? PRO_PLAN_ID : value;
}

/** Whether a plan value, stored or sent, names Pro under either id. */
export function isProPlan(value: string): boolean {
	return value === PRO_PLAN_ID || value === LEGACY_PRO_PLAN_ID;
}

/** The id to send to the console for a plan value: Pro under either id becomes `CONSOLE_PRO_PLAN_ID`. */
export function toConsolePlanId(value: string): string {
	return isProPlan(value) ? CONSOLE_PRO_PLAN_ID : value;
}
