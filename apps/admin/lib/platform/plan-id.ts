// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The Pro plan's internal id, after the rename of alethialabs-io/alethialabs#7989 (PR #8325).
//
// Until #7989 the plan sold as Pro had the internal id `team`. The console's migration 0194 renamed
// the `billing_plan` enum value and rewrote every stored copy this app reads to `pro`
// (organization_billing, enterprise_contract, early_access_request, plan_gift), and the text
// columns' CHECK constraints now admit only `pro` — so no value this app reads can say `team` any
// more, and it no longer reads one.
//
// `CONSOLE_PRO_PLAN_ID` is what this app SENDS for Pro on the console's platform routes (set-plan,
// gifts). It was `team` while production could still run a console that predated #8325; production
// carries #8325 now, so it is `pro`, ahead of the console dropping its `team` alias
// (alethialabs-io/alethialabs#8323).
//
// Imports stay relative: the staff app's vitest runs without the `@/` alias.

/** The Pro plan's id. */
export const PRO_PLAN_ID = "pro";

/** The id this app sends to the console for Pro. */
export const CONSOLE_PRO_PLAN_ID: typeof PRO_PLAN_ID = PRO_PLAN_ID;
