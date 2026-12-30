// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The funnel parser reads both shapes the console route answers (alethialabs#10562) and refuses
// anything else, so the page never renders a field it did not expect.

import { describe, expect, it } from "vitest";
import {
	STAGES,
	dailyRows,
	funnelHref,
	funnelQuery,
	parseFunnelReport,
	parseIncludeInternal,
	totalsMatrix,
} from "../../../app/funnel/report";
import { legacyBody, v2Body } from "./fixtures";

describe("parseFunnelReport", () => {
	it("reads the v2 shape with its scope, medians and eight stages", () => {
		const report = parseFunnelReport(v2Body());
		expect(report).not.toBeNull();
		expect(report?.scope).toBe("outside");
		expect(report?.medians?.firstPlan).toEqual({ minutes: 12.5, reached: 2 });
		expect(report?.medians?.firstApply).toEqual({ minutes: null, reached: 0 });
		expect(report?.stages).toEqual(STAGES.map((s) => s.key));
	});

	it("reads scope all", () => {
		expect(parseFunnelReport({ ...v2Body(), scope: "all" })?.scope).toBe("all");
	});

	it("falls back to the old six-stage shape as unfiltered, without medians", () => {
		const report = parseFunnelReport(legacyBody());
		expect(report).not.toBeNull();
		expect(report?.scope).toBe("unfiltered");
		expect(report?.medians).toBeNull();
		expect(report?.stages).not.toContain("first_plan");
		expect(report?.stages).not.toContain("first_scan_or_design");
		expect(report?.stages).toHaveLength(6);
	});

	it("refuses a new stage in the old shape", () => {
		const body = legacyBody();
		body.totals.push({ stage: "first_plan", cloud: null, count: 1 });
		expect(parseFunnelReport(body)).toBeNull();
	});

	it("refuses an extra field at any level", () => {
		expect(parseFunnelReport({ ...v2Body(), userId: "u_1" })).toBeNull();
		expect(parseFunnelReport({ ...legacyBody(), email: "a@b.c" })).toBeNull();
		const body = v2Body();
		expect(
			parseFunnelReport({
				...body,
				medians: { ...body.medians, firstPlan: { minutes: 1, reached: 1, ids: [] } },
			}),
		).toBeNull();
	});

	it("refuses a malformed report", () => {
		expect(parseFunnelReport(null)).toBeNull();
		expect(parseFunnelReport("nope")).toBeNull();
		expect(parseFunnelReport({ ...v2Body(), scope: "internal" })).toBeNull();
		expect(parseFunnelReport({ ...v2Body(), medians: undefined })).toBeNull();
		const body = v2Body();
		expect(
			parseFunnelReport({
				...body,
				medians: { ...body.medians, firstApply: { minutes: -1, reached: 1 } },
			}),
		).toBeNull();
		expect(parseFunnelReport({ ...legacyBody(), from: "1 Dec" })).toBeNull();
	});
});

describe("query and links", () => {
	it("always asks the console for v2, and for internal organizations only when on", () => {
		expect(funnelQuery(30, false)).toBe("days=30&format=v2");
		expect(funnelQuery(7, true)).toBe("days=7&format=v2&include_internal=1");
	});

	it("keeps the scope on the page's own links", () => {
		expect(funnelHref(90, false)).toBe("/funnel?days=90");
		expect(funnelHref(90, true)).toBe("/funnel?days=90&include_internal=1");
	});

	it("turns internal organizations on only for 1", () => {
		expect(parseIncludeInternal(undefined)).toBe(false);
		expect(parseIncludeInternal("0")).toBe(false);
		expect(parseIncludeInternal("true")).toBe(false);
		expect(parseIncludeInternal("1")).toBe(true);
	});
});

describe("totalsMatrix and dailyRows", () => {
	it("count the new stages", () => {
		const report = parseFunnelReport(v2Body());
		if (report === null) throw new Error("fixture did not parse");
		const matrix = totalsMatrix(report);
		expect(matrix.clouds).toEqual([null, "aws"]);
		expect(matrix.stageTotal("first_plan")).toBe(2);
		expect(matrix.get("first_scan_or_design", null)).toBe(3);
		const rows = dailyRows(report);
		expect(rows.map((r) => r.day)).toEqual(["2026-12-02", "2026-12-01"]);
		expect(rows[0]?.counts.first_plan).toBe(2);
		expect(rows[1]?.counts.first_scan_or_design).toBe(3);
	});
});
