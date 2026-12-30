// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Console answers for the funnel tests, in the two shapes the route sends (alethialabs#10562).

/** The old six-stage answer, from a console that predates `?format=v2`. */
export function legacyBody() {
	return {
		from: "2026-12-01",
		to: "2026-12-02",
		days: ["2026-12-01", "2026-12-02"],
		cells: [
			{ day: "2026-12-01", stage: "signed_up", cloud: null, count: 4 },
			{ day: "2026-12-02", stage: "cloud_connected", cloud: "aws", count: 2 },
		],
		totals: [
			{ stage: "signed_up", cloud: null, count: 4 },
			{ stage: "cloud_connected", cloud: "aws", count: 2 },
		],
	};
}

/** The v2 answer: eight stages, the scope and the medians. */
export function v2Body() {
	return {
		from: "2026-12-01",
		to: "2026-12-02",
		days: ["2026-12-01", "2026-12-02"],
		cells: [
			{ day: "2026-12-01", stage: "signed_up", cloud: null, count: 5 },
			{ day: "2026-12-01", stage: "first_scan_or_design", cloud: null, count: 3 },
			{ day: "2026-12-02", stage: "first_plan", cloud: "aws", count: 2 },
		],
		totals: [
			{ stage: "signed_up", cloud: null, count: 5 },
			{ stage: "first_scan_or_design", cloud: null, count: 3 },
			{ stage: "first_plan", cloud: "aws", count: 2 },
		],
		scope: "outside",
		medians: {
			firstPlan: { minutes: 12.5, reached: 2 },
			firstApply: { minutes: null, reached: 0 },
		},
	};
}
