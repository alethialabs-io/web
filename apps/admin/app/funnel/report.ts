// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The staff app's read of the console funnel (REL-L12, #6913). The console computes it
// (apps/console/lib/queries/funnel.ts) and answers it on /api/internal/platform/funnel; this file is
// the consumer's half of that wire contract. It is strict on purpose: the page must only ever render
// days, stages, clouds, counts, the scope and two medians, so a body carrying any other field — an
// identifier added upstream by mistake — fails the parse and the page shows an error instead.
//
// Two shapes are accepted (alethialabs#10562). This page asks for `?format=v2`: eight stages, a
// `scope` and `medians`. A console that predates that PR ignores the parameter and answers the old
// six-stage shape, counting every organization; that shape is still parsed, so the page keeps
// working while production lags a promotion behind, and says it is showing the old report.
//
// A sibling app may not import console code (apps/admin/eslint.config.mjs), so the stage lists are
// restated here. A stage the console adds without this list following fails the parse loudly; that
// is the intended failure, not drift.

import { z } from "zod";

const STAGE_KEYS = [
	"signed_up",
	"organization_created",
	"first_scan_or_design",
	"first_plan",
	"cloud_connected",
	"project_created",
	"first_deploy",
	"subscribed",
] as const;

/** The six stages the old (pre-v2) report carries; it has no scan/design or plan stage. */
const LEGACY_STAGE_KEYS = [
	"signed_up",
	"organization_created",
	"cloud_connected",
	"project_created",
	"first_deploy",
	"subscribed",
] as const;

/** One funnel stage key. */
export type FunnelStage = (typeof STAGE_KEYS)[number];

/** The funnel stages, in funnel order, with the label the page shows for each. */
export const STAGES: readonly { key: FunnelStage; label: string }[] = [
	{ key: "signed_up", label: "Signed up" },
	{ key: "organization_created", label: "Organization created" },
	{ key: "first_scan_or_design", label: "First scan or design" },
	{ key: "first_plan", label: "First plan" },
	{ key: "cloud_connected", label: "Cloud connected" },
	{ key: "project_created", label: "Project created" },
	{ key: "first_deploy", label: "First deploy" },
	{ key: "subscribed", label: "First payment" },
];

/** The window lengths the page offers, in days. The console accepts 1..90. */
export const WINDOW_CHOICES = [7, 30, 90] as const;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
// A cloud is a short lowercase provider key; null when the stage has no cloud or the row named none.
const cloud = z.string().regex(/^[a-z]{2,20}$/).nullable();
const count = z.number().int().nonnegative();

/** The counts half shared by both shapes, over the given stage keys; strict at every level. */
function countsShape<const K extends readonly [string, ...string[]]>(keys: K) {
	const stage = z.enum(keys);
	return {
		from: day,
		to: day,
		days: z.array(day),
		cells: z.array(z.object({ day, stage, cloud, count }).strict()),
		totals: z.array(z.object({ stage, cloud, count }).strict()),
	};
}

const medianSchema = z
	.object({
		minutes: z.number().nonnegative().nullable(),
		reached: count,
	})
	.strict();

/** The v2 report (`?format=v2`): eight stages, the scope and the two medians. */
export const funnelReportV2Schema = z
	.object({
		...countsShape(STAGE_KEYS),
		scope: z.enum(["outside", "all"]),
		medians: z
			.object({ firstPlan: medianSchema, firstApply: medianSchema })
			.strict(),
	})
	.strict();

/** The old report, from a console that predates `?format=v2`: six stages, nothing else. */
export const funnelReportLegacySchema = z.object(countsShape(LEGACY_STAGE_KEYS)).strict();

/** One median: minutes (null when nobody got there) and how many people it is taken over. */
export type FunnelMedian = z.infer<typeof medianSchema>;

/**
 * Which organizations the report counts. `outside`: internal and test ones left out. `all`: every
 * one, by request. `unfiltered`: an old console that cannot leave any out, so it counted every one.
 */
export type FunnelScope = "outside" | "all" | "unfiltered";

/** The report the page renders, whichever shape the console answered. */
export interface FunnelReport {
	from: string;
	to: string;
	days: string[];
	cells: { day: string; stage: FunnelStage; cloud: string | null; count: number }[];
	totals: { stage: FunnelStage; cloud: string | null; count: number }[];
	scope: FunnelScope;
	/** The stages the console reported; the old shape lacks the scan/design and plan stages. */
	stages: readonly FunnelStage[];
	/** Null when the console predates the medians. */
	medians: { firstPlan: FunnelMedian; firstApply: FunnelMedian } | null;
}

/**
 * Parses a console answer: the v2 shape first, then the old one. Returns null when the body is
 * neither, so the page can say it does not recognise the report.
 */
export function parseFunnelReport(body: unknown): FunnelReport | null {
	const v2 = funnelReportV2Schema.safeParse(body);
	if (v2.success) return { ...v2.data, stages: STAGE_KEYS };
	const legacy = funnelReportLegacySchema.safeParse(body);
	if (legacy.success) {
		return { ...legacy.data, scope: "unfiltered", stages: LEGACY_STAGE_KEYS, medians: null };
	}
	return null;
}

/** The console route's query string for a window and scope; always asks for the v2 shape. */
export function funnelQuery(days: number, includeInternal: boolean): string {
	const params = new URLSearchParams({ days: String(days), format: "v2" });
	if (includeInternal) params.set("include_internal", "1");
	return params.toString();
}

/** The page's own URL for a window and scope, so each control keeps the other's setting. */
export function funnelHref(days: number, includeInternal: boolean): string {
	return includeInternal ? `/funnel?days=${days}&include_internal=1` : `/funnel?days=${days}`;
}

/** Display names for the provider keys the console uses; an unknown key shows as itself. */
const CLOUD_LABELS: Record<string, string> = {
	aws: "AWS",
	gcp: "GCP",
	azure: "Azure",
	hetzner: "Hetzner",
	alibaba: "Alibaba",
	digitalocean: "DigitalOcean",
	civo: "Civo",
};

/** The label for a cloud column; `null` is the column for counts no cloud applies to. */
export function cloudLabel(key: string | null): string {
	if (key === null) return "No cloud";
	return CLOUD_LABELS[key] ?? key;
}

/** Parses the window choice from `?days=`, falling back to 30 for anything not offered. */
export function parseWindow(raw: string | undefined): (typeof WINDOW_CHOICES)[number] {
	const n = Number(raw);
	return WINDOW_CHOICES.find((c) => c === n) ?? 30;
}

/** Parses `?include_internal=`: on only for `1`, so the default is outside organizations. */
export function parseIncludeInternal(raw: string | undefined): boolean {
	return raw === "1";
}

/** A stage × cloud matrix of window totals, with the clouds that appear in it (null first). */
export function totalsMatrix(report: FunnelReport): {
	clouds: (string | null)[];
	get: (stage: FunnelStage, cloud: string | null) => number;
	stageTotal: (stage: FunnelStage) => number;
} {
	const map = new Map<string, number>();
	const clouds = new Set<string | null>();
	for (const t of report.totals) {
		map.set(`${t.stage}|${t.cloud ?? ""}`, t.count);
		clouds.add(t.cloud);
	}
	const ordered = [...clouds].sort((a, b) =>
		a === null ? -1 : b === null ? 1 : a.localeCompare(b),
	);
	return {
		clouds: ordered,
		get: (s, c) => map.get(`${s}|${c ?? ""}`) ?? 0,
		stageTotal: (s) =>
			report.totals.filter((t) => t.stage === s).reduce((sum, t) => sum + t.count, 0),
	};
}

/** Per-day counts for each stage summed across clouds, newest day first. */
export function dailyRows(
	report: FunnelReport,
): { day: string; counts: Record<FunnelStage, number> }[] {
	const byDay = new Map<string, Record<FunnelStage, number>>();
	for (const d of report.days) {
		byDay.set(d, {
			signed_up: 0,
			organization_created: 0,
			first_scan_or_design: 0,
			first_plan: 0,
			cloud_connected: 0,
			project_created: 0,
			first_deploy: 0,
			subscribed: 0,
		});
	}
	for (const c of report.cells) {
		const row = byDay.get(c.day);
		if (row) row[c.stage] += c.count;
	}
	return [...byDay.entries()]
		.map(([d, counts]) => ({ day: d, counts }))
		.sort((a, b) => b.day.localeCompare(a.day));
}
