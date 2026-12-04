// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// What is sent to the console for Pro after alethialabs#7989: `pro`, never the legacy `team`, which
// the console stops accepting with alethialabs#8323.

import { describe, expect, it } from "vitest";
import { CONSOLE_PRO_PLAN_ID, PRO_PLAN_ID } from "../../../lib/platform/plan-id";

describe("CONSOLE_PRO_PLAN_ID", () => {
	it("sends Pro to the console as `pro`", () => {
		expect(CONSOLE_PRO_PLAN_ID).toBe("pro");
		expect(CONSOLE_PRO_PLAN_ID).toBe(PRO_PLAN_ID);
	});
});
