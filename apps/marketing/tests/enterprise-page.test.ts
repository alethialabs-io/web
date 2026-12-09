// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The enterprise page's claims, held to the plan catalog. The Pro vs Enterprise table renders the
// catalog's own lines; `compareRows` silently drops a line the catalog no longer lists (so the page
// can only under-claim), and THIS test is what turns that drop into a red build instead of a
// quietly thinner table.

import { describe, expect, it } from "vitest";
import {
	COMPARE,
	CONTACT,
	ENTERPRISE,
	PILLARS,
	PRO,
	QUESTIONS,
	TRACE_DECISION,
	catalogItems,
	compareRows,
} from "../components/landing/enterprise/content";
import { MESSAGES } from "../i18n/messages";

describe("enterprise page content", () => {
	it("compares Enterprise with the plan it builds on, by the catalog's own names", () => {
		expect(ENTERPRISE.id).toBe("enterprise");
		expect(PRO).not.toBeNull();
		expect(PRO?.name).toBe("Pro");
	});

	it("names only lines the catalog lists, so no row loses a line silently", () => {
		const ent = catalogItems(ENTERPRISE);
		const pro = catalogItems(PRO);
		for (const row of COMPARE) {
			for (const line of row.enterprise) expect(ent, `${row.area}: ${line}`).toContain(line);
			for (const line of row.proItems ?? []) expect(pro, `${row.area}: ${line}`).toContain(line);
		}
		const resolved = compareRows();
		expect(resolved).toHaveLength(COMPARE.length);
		resolved.forEach((row, i) => expect(row.enterprise).toEqual(COMPARE[i]?.enterprise));
	});

	it("drops a line the catalog stopped listing rather than claiming it", () => {
		const thinner = { ...ENTERPRISE, included: [{ label: "Identity", items: ["SSO / SAML"] }] };
		const rows = compareRows(PRO, thinner);
		expect(rows.map((r) => r.area)).toEqual(["Sign-in"]);
		expect(rows[0]?.enterprise).toEqual(["SSO / SAML"]);
	});

	it("keeps SCIM as coming soon wherever the page mentions it", () => {
		const text = [...PILLARS.map((p) => p.body), ...QUESTIONS.map((q) => q.a), ...COMPARE.flatMap((r) => r.enterprise)];
		const scim = text.filter((t) => t.includes("SCIM"));
		expect(scim.length).toBeGreaterThan(0);
		for (const t of scim) expect(t.toLowerCase()).toContain("coming soon");
	});

	it("keeps SCIM as coming soon in Bulgarian too, and the page copy it renders there", () => {
		const bg = MESSAGES.bg.enterprise;
		const text = [
			...Object.values(bg.pillars).flatMap((p) => (typeof p === "string" ? [p] : [p.body])),
			...Object.values(bg.why.questions).map((q) => q.a),
		];
		const scim = text.filter((t) => t.includes("SCIM"));
		expect(scim.length).toBeGreaterThan(0);
		for (const t of scim) expect(t).toContain("скоро");
	});

	it("claims no reply time, uptime figure or signed activity record", () => {
		const text = [...PILLARS.map((p) => p.body), ...QUESTIONS.map((q) => q.a), TRACE_DECISION].join(" ");
		expect(text).not.toMatch(/working day|within \d|\d+(\.\d+)?\s?%|99\./i);
		// "Signed" belongs to an apply's receipt only; the activity record is not signed.
		for (const m of text.matchAll(/signed (\w+)/gi)) expect(m[1]?.toLowerCase()).toBe("receipt");
	});

	it("sends every enterprise action to the one contact-sales form", () => {
		expect(CONTACT).toBe("/contact/sales");
	});
});
