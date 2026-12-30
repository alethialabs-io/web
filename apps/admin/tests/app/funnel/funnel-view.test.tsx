// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The funnel view's states: the v2 report with its medians and scope, the old report the page falls
// back to, a window with no activity, and the scope toggle's two positions.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FunnelView, ScopeToggle } from "../../../app/funnel/funnel-view";
import { type FunnelReport, STAGES, parseFunnelReport } from "../../../app/funnel/report";
import { legacyBody, v2Body } from "./fixtures";

/** Parses a fixture, failing the test if it does not. */
function parsed(body: unknown): FunnelReport {
	const report = parseFunnelReport(body);
	if (report === null) throw new Error("fixture did not parse");
	return report;
}

/** The text of the table row for one stage, tags stripped. */
function stageRow(html: string, stage: string): string {
	const match = new RegExp(`<tr[^>]*data-stage="${stage}"[^>]*>(.*?)</tr>`).exec(html);
	return (match?.[1] ?? "").replace(/<[^>]+>/g, "|");
}

describe("FunnelView", () => {
	it("shows the eight stages in order, the scope and the medians", () => {
		const html = renderToStaticMarkup(<FunnelView report={parsed(v2Body())} />);
		const positions = STAGES.map((s) => html.indexOf(`data-stage="${s.key}"`));
		expect(positions.every((p) => p >= 0)).toBe(true);
		expect([...positions].sort((a, b) => a - b)).toEqual(positions);
		expect(html).toContain('data-scope="outside"');
		expect(html).toContain("Outside organizations only");
		expect(html).toContain("13 min");
		expect(html).toContain("over 2 people");
		expect(html).toContain("Not enough runs yet");
		expect(stageRow(html, "first_plan")).toContain("|2|");
	});

	it("says when every organization is counted by request", () => {
		const html = renderToStaticMarkup(
			<FunnelView report={parsed({ ...v2Body(), scope: "all" })} />,
		);
		expect(html).toContain("All organizations, internal and test ones included.");
	});

	it("shows the old report with dashes for the stages it lacks and no medians", () => {
		const html = renderToStaticMarkup(<FunnelView report={parsed(legacyBody())} />);
		expect(html).toContain('data-scope="unfiltered"');
		expect(html).toContain("has not been updated");
		expect(html).toContain("does not report medians yet");
		expect(stageRow(html, "first_plan")).toContain("—");
		expect(stageRow(html, "first_scan_or_design")).toContain("—");
		expect(stageRow(html, "signed_up")).toContain("|4|");
	});

	it("shows an empty state, with the scope, when nothing happened", () => {
		const html = renderToStaticMarkup(
			<FunnelView report={parsed({ ...v2Body(), cells: [], totals: [] })} />,
		);
		expect(html).toContain("No funnel activity");
		expect(html).toContain('data-scope="outside"');
	});
});

describe("ScopeToggle", () => {
	it("is off by default and links to the internal scope", () => {
		const html = renderToStaticMarkup(<ScopeToggle days={30} includeInternal={false} />);
		expect(html).toContain('aria-checked="false"');
		expect(html).toContain('href="/funnel?days=30&amp;include_internal=1"');
		expect(html).toContain("Include internal organizations");
	});

	it("when on, links back to outside organizations", () => {
		const html = renderToStaticMarkup(<ScopeToggle days={7} includeInternal />);
		expect(html).toContain('aria-checked="true"');
		expect(html).toContain('href="/funnel?days=7"');
	});
});
