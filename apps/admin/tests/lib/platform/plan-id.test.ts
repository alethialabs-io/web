// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The Pro plan id across alethialabs#7989: a stored `team` reads as `pro`, and what is sent to the
// console is the id the deployed console accepts.

import { describe, expect, it } from "vitest";
import { CONSOLE_PRO_PLAN_ID, isProPlan, normalizePlanId, toConsolePlanId } from "../../../lib/platform/plan-id";

describe("normalizePlanId", () => {
	it("reads the legacy `team` as `pro`", () => {
		expect(normalizePlanId("team")).toBe("pro");
	});

	it.each(["pro", "community", "enterprise", "ai_plus", "ai_max"])("leaves %j as it is", (id) => {
		expect(normalizePlanId(id)).toBe(id);
	});
});

describe("isProPlan", () => {
	it.each(["team", "pro"])("is true for %j", (id) => {
		expect(isProPlan(id)).toBe(true);
	});

	it.each(["community", "enterprise", "ai_plus", "ai_max", "Pro", ""])("is false for %j", (id) => {
		expect(isProPlan(id)).toBe(false);
	});
});

describe("toConsolePlanId", () => {
	it("sends `team` for Pro while production may run a console that predates #8325", () => {
		// Flip this (and CONSOLE_PRO_PLAN_ID) to `pro` once the promotion carrying #8325 is on prod.
		expect(CONSOLE_PRO_PLAN_ID).toBe("team");
	});

	it.each(["team", "pro"])("sends Pro stored as %j under CONSOLE_PRO_PLAN_ID", (id) => {
		expect(toConsolePlanId(id)).toBe(CONSOLE_PRO_PLAN_ID);
	});

	it.each(["community", "enterprise"])("sends %j unchanged", (id) => {
		expect(toConsolePlanId(id)).toBe(id);
	});
});
