// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import Link from "next/link";
import { Filter } from "lucide-react";
import { formatMinutes } from "@repo/format";
import { EmptyState } from "@repo/ui/empty";
import { SectionHeading } from "@repo/ui/section-heading";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@repo/ui/table";
import { cn } from "@repo/ui/utils";
import {
	type FunnelMedian,
	type FunnelReport,
	type FunnelScope,
	type FunnelStage,
	STAGES,
	WINDOW_CHOICES,
	cloudLabel,
	dailyRows,
	funnelHref,
	totalsMatrix,
} from "./report";

/** Formats a count with thousands separators. */
function fmt(n: number): string {
	return n.toLocaleString("en-US");
}

/** The 7 / 30 / 90-day window switch — plain links, so the page stays a server render. */
export function WindowSwitch({
	days,
	includeInternal,
}: {
	days: number;
	includeInternal: boolean;
}) {
	return (
		<nav aria-label="Window" className="flex items-center gap-1 rounded-md border p-0.5">
			{WINDOW_CHOICES.map((choice) => (
				<Link
					key={choice}
					href={funnelHref(choice, includeInternal)}
					aria-current={choice === days ? "page" : undefined}
					className={cn(
						"rounded px-2 py-1 text-xs transition-colors",
						choice === days
							? "bg-muted font-medium text-foreground"
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{choice} days
				</Link>
			))}
		</nav>
	);
}

/**
 * The "include internal organizations" toggle, off by default. A link to the other scope rather
 * than a form control, like the window switch, so the page stays a server render.
 */
export function ScopeToggle({
	days,
	includeInternal,
}: {
	days: number;
	includeInternal: boolean;
}) {
	return (
		<Link
			href={funnelHref(days, !includeInternal)}
			role="switch"
			aria-checked={includeInternal}
			className="flex items-center gap-2 rounded-md border px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
		>
			<span
				aria-hidden
				className={cn(
					"flex h-3.5 w-6 items-center rounded-full border p-px transition-colors",
					includeInternal ? "justify-end bg-foreground" : "justify-start bg-muted",
				)}
			>
				<span className="size-2.5 rounded-full bg-background" />
			</span>
			Include internal organizations
		</Link>
	);
}

/** What the page says about which organizations a report counts. */
export function scopeDescription(scope: FunnelScope): string {
	switch (scope) {
		case "outside":
			return "Outside organizations only: staff, QA, e2e and test organizations are left out.";
		case "all":
			return "All organizations, internal and test ones included.";
		case "unfiltered":
			return "All organizations, internal and test ones included: the console has not been updated to leave them out yet, so the toggle has no effect and the scan/design and plan stages and the medians are missing.";
	}
}

/** One median: the duration and how many people it is taken over, or that there are too few. */
function MedianItem({ label, median }: { label: string; median: FunnelMedian }) {
	return (
		<div className="space-y-1 rounded-md border p-4">
			<dt className="text-sm text-muted-foreground">{label}</dt>
			{median.reached === 0 || median.minutes === null ? (
				<dd className="text-sm">Not enough runs yet</dd>
			) : (
				<dd className="flex items-baseline gap-2">
					<span className="text-lg font-semibold tabular-nums">
						{formatMinutes(median.minutes)}
					</span>
					<span className="text-sm text-muted-foreground">
						over {fmt(median.reached)} {median.reached === 1 ? "person" : "people"}
					</span>
				</dd>
			)}
		</div>
	);
}

/** The two sign-up medians, or why they are absent. */
function Medians({ medians }: { medians: FunnelReport["medians"] }) {
	return (
		<section className="space-y-3">
			<SectionHeading
				title="Time from sign-up"
				description="Median time from signing up in this window to the person's own first successful plan and apply."
			/>
			{medians === null ? (
				<p className="text-sm text-muted-foreground">
					This console does not report medians yet.
				</p>
			) : (
				<dl className="grid gap-3 sm:grid-cols-2">
					<MedianItem label="To first plan" median={medians.firstPlan} />
					<MedianItem label="To first apply" median={medians.firstApply} />
				</dl>
			)}
		</section>
	);
}

/**
 * The funnel, read-only: the scope it counts, the sign-up medians, window totals per stage and
 * per cloud, then the per-day counts. Every number on it is an aggregate; the report it renders can
 * carry nothing else (./report.ts). A stage the console did not report shows as a dash.
 */
export function FunnelView({ report }: { report: FunnelReport }) {
	const scope = (
		<p data-scope={report.scope} className="text-sm text-muted-foreground">
			{scopeDescription(report.scope)}
		</p>
	);

	if (report.totals.length === 0) {
		return (
			<div className="space-y-4">
				{scope}
				<EmptyState
					className="rounded-md border"
					icon={<Filter />}
					title="No funnel activity"
					description={`Nothing reached any stage between ${report.from} and ${report.to} (UTC).`}
				/>
			</div>
		);
	}

	const matrix = totalsMatrix(report);
	const daily = dailyRows(report);
	const reported = new Set<FunnelStage>(report.stages);
	const show = (s: FunnelStage, n: number) => (reported.has(s) ? fmt(n) : "—");

	return (
		<div className="space-y-8">
			{scope}
			<Medians medians={report.medians} />

			<section className="space-y-3">
				<SectionHeading
					title="By stage and cloud"
					description={`First time each organization reached a stage, ${report.from} to ${report.to} (UTC). Sign-up, organization, scan or design, and payment have no cloud.`}
				/>
				<div className="overflow-x-auto rounded-md border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Stage</TableHead>
								<TableHead className="text-right">Total</TableHead>
								{matrix.clouds.map((c) => (
									<TableHead key={c ?? "none"} className="text-right">
										{cloudLabel(c)}
									</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{STAGES.map((s) => (
								<TableRow key={s.key} data-stage={s.key}>
									<TableCell className="font-medium">{s.label}</TableCell>
									<TableCell className="text-right tabular-nums">
										{show(s.key, matrix.stageTotal(s.key))}
									</TableCell>
									{matrix.clouds.map((c) => (
										<TableCell
											key={c ?? "none"}
											className="text-right tabular-nums text-muted-foreground"
										>
											{show(s.key, matrix.get(s.key, c))}
										</TableCell>
									))}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			</section>

			<section className="space-y-3">
				<SectionHeading
					title="By day"
					description="Each stage summed across clouds, newest day first."
				/>
				<div className="overflow-x-auto rounded-md border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Day (UTC)</TableHead>
								{STAGES.map((s) => (
									<TableHead key={s.key} className="text-right">
										{s.label}
									</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{daily.map((row) => (
								<TableRow key={row.day}>
									<TableCell className="font-mono text-xs">{row.day}</TableCell>
									{STAGES.map((s) => (
										<TableCell key={s.key} className="text-right tabular-nums">
											{show(s.key, row.counts[s.key])}
										</TableCell>
									))}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			</section>
		</div>
	);
}
