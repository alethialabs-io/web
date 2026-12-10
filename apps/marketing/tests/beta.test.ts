// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BetaProgrammeView, cloudName, goalAnchor } from "../components/beta/beta-programme-view";
import betaProgrammeJson from "../content/releases/beta-programme.json";
import { FALLBACK_BETA_PROGRAMME } from "../content/releases/next";
import { readBetaProgramme } from "../lib/releases/beta-programme";
import { BETA_GOALS_REVALIDATE_SECONDS, getBetaProgramme } from "../lib/releases/live-goals";

/** The committed document as a fresh mutable value. */
const doc = (): { [key: string]: unknown } => JSON.parse(JSON.stringify(betaProgrammeJson));

/** The committed document with a fifth cloud added to every per-cloud goal: the page must render it unprompted. */
function withFifthCloud(): unknown {
	const d = JSON.parse(JSON.stringify(betaProgrammeJson));
	d.clouds = [...d.clouds, "alibaba"];
	for (const p of d.predicates) {
		if (p.per_cloud) p.cells.push({ cloud: "alibaba", state: "unmeasured", reason: "no `cli-demo` bundle yet", evidence: [] });
	}
	return d;
}

describe("the published beta programme", () => {
	it("the committed copy validates, and every per-cloud goal has one cell per cloud in order", () => {
		const p = readBetaProgramme(betaProgrammeJson);
		expect(p.predicates.length).toBeGreaterThan(0);
		for (const goal of p.predicates.filter((g) => g.perCloud)) expect(goal.cells.map((c) => c.cloud)).toEqual(p.clouds);
		expect(FALLBACK_BETA_PROGRAMME).toEqual(p);
	});

	it("reads whatever clouds the document carries", () => {
		const p = readBetaProgramme(withFifthCloud());
		expect(p.clouds.at(-1)).toBe("alibaba");
		expect(p.predicates.filter((g) => g.perCloud).every((g) => g.cells.at(-1)?.cloud === "alibaba")).toBe(true);
	});

	it("refuses what it does not recognise rather than guessing", () => {
		const bad = (mutate: (d: { [key: string]: unknown }) => void) => {
			const d = doc();
			mutate(d);
			return () => readBetaProgramme(d);
		};
		expect(bad((d) => (d.schemaVersion = 2))).toThrow(/schemaVersion/);
		expect(bad((d) => (d.clouds = ["aws", "aws"]))).toThrow(/repeats/);
		expect(bad((d) => (d.clouds = [...(Array.isArray(d.clouds) ? d.clouds : []), "alibaba"]))).toThrow(/cloud list/);
		expect(bad((d) => (d.derived_at = "yesterday"))).toThrow(/derived_at/);
		expect(() => readBetaProgramme(JSON.parse(JSON.stringify(betaProgrammeJson).replace('"state":"met"', '"state":"green"')))).toThrow(/state/);
		expect(() => readBetaProgramme(JSON.parse(JSON.stringify(betaProgrammeJson).replace(/"url":"https:\/\/github\.com[^"]*"/, '"url":"javascript:alert(1)"')))).toThrow(/https/);
		expect(() => readBetaProgramme(null)).toThrow(/object/);
	});

	it("allows a document with no snapshot instant (every age limit is then not measured)", () => {
		const d = doc();
		d.derived_at = null;
		expect(readBetaProgramme(d).derivedAt).toBeNull();
	});
});

describe("the live read of the programme", () => {
	const answering = (body: string, status = 200) => vi.fn<typeof fetch>(async () => new Response(body, { status }));

	it("is live when the published document validates, and the committed copy otherwise", async () => {
		expect((await getBetaProgramme(answering(JSON.stringify(withFifthCloud())))).live).toBe(true);
		for (const r of [await getBetaProgramme(answering("nope", 404)), await getBetaProgramme(answering("{}"))]) {
			expect(r.live).toBe(false);
			expect(r.programme).toEqual(FALLBACK_BETA_PROGRAMME);
		}
	});

	it("re-renders /beta as often as the document is re-read", () => {
		const page = readFileSync(join(import.meta.dirname, "../app/beta/page.tsx"), "utf8");
		expect(page).toContain(`export const revalidate = ${BETA_GOALS_REVALIDATE_SECONDS};`);
	});
});

describe("the /beta view", () => {
	const html = renderToStaticMarkup(createElement(BetaProgrammeView, { programme: readBetaProgramme(withFifthCloud()), live: true }));

	it("draws the overview as a real table with one column per cloud the document carries", () => {
		expect(html).toContain("<table");
		expect(html).toContain("<caption");
		const p = readBetaProgramme(withFifthCloud());
		for (const cloud of p.clouds) expect(html).toContain(`>${cloudName(cloud)}</th>`);
		expect((html.match(/<th scope="col"/g) ?? []).length).toBe(p.clouds.length + 1);
	});

	it("makes every goal and every goal-on-a-cloud a disclosure a link can open", () => {
		const p = readBetaProgramme(withFifthCloud());
		for (const goal of p.predicates) {
			expect(html).toContain(`<details id="${goalAnchor(goal.id)}"`);
			for (const cell of goal.cells) expect(html).toContain(`id="${goalAnchor(goal.id, cell.cloud)}"`);
		}
		expect(html).toContain('href="#b2-alibaba"');
	});

	it("links public evidence and only names private evidence", () => {
		const p = readBetaProgramme(betaProgrammeJson);
		const all = p.predicates.flatMap((g) => [...g.parts, ...g.cells].flatMap((x) => x.evidence));
		const view = renderToStaticMarkup(createElement(BetaProgrammeView, { programme: p, live: true }));
		for (const e of all) {
			if (e.url !== null) expect(view).toContain(`href="${e.url}"`);
		}
		expect(view).not.toContain('href="javascript:');
	});

	it("says so when it shows the committed copy instead of the live one", () => {
		const stale = renderToStaticMarkup(createElement(BetaProgrammeView, { programme: FALLBACK_BETA_PROGRAMME, live: false }));
		expect(stale).toContain('role="status"');
		expect(html).not.toContain('role="status"');
	});
});
