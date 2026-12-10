// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { ReactNode } from "react";
import { CLOUD_LABELS, isCloudSlug } from "@repo/cloud-catalog";
import { formatDate } from "@repo/format";
import { disp, eyebrow, mono, Wrap } from "@repo/brand/site-primitives";
import { InlineText } from "@/components/releases/release-parts";
import { BETA_GOAL_COPY } from "@/content/releases/beta-goals-copy";
import { BETA_IDS } from "@/lib/releases/beta-goals";
import type { BetaProgramme, ProgrammeEvidence, ProgrammePredicate, ProgrammeState } from "@/lib/releases/beta-programme";

/**
 * The beta programme, as /beta shows it: an overview table of the per-cloud goals, then every goal
 * as a disclosure holding its parts, its cloud-by-cloud verdicts, the reason for each and links to
 * the evidence. Server-rendered, native `<table>` and `<details>`, so it reads and works without
 * JavaScript; OpenFromHash only opens the goal a link points at.
 *
 * The clouds are the document's, never a list of this site's: a cloud added to or dropped from the
 * beta shows up here with the next published evaluation. Every state and reason is the evaluator's,
 * verbatim. English only (founder ruling 2026-12-09: a page is Bulgarian only once fully translated).
 */

/** How each state reads: a decorative glyph and the words a screen reader hears. Grayscale only. */
const STATE_VIEW: Record<ProgrammeState, { glyph: string; word: string; ink: string }> = {
	met: { glyph: "●", word: "Met", ink: "var(--text-primary)" },
	unmet: { glyph: "○", word: "Not met", ink: "var(--text-secondary)" },
	unmeasured: { glyph: "◌", word: "Not measured", ink: "var(--text-tertiary)" },
};

/** A cloud's display name: the catalog's label when it knows the slug, else the slug itself. */
export function cloudName(slug: string): string {
	return isCloudSlug(slug) ? CLOUD_LABELS[slug] : slug;
}

/** The anchor of a goal (`b7`) or of one cloud's verdict on it (`b2-aws`). */
export function goalAnchor(id: string, cloud?: string): string {
	return cloud === undefined ? id.toLowerCase() : `${id.toLowerCase()}-${cloud}`;
}

/** A goal's plain-English name and line, from the curated copy when it has one, else the formal title. */
function goalCopy(p: ProgrammePredicate): { title: string; detail: string | null } {
	const id = BETA_IDS.find((b) => b === p.id);
	return id === undefined ? { title: p.title, detail: null } : BETA_GOAL_COPY[id];
}

/** An instant as "10 Dec 2026, 14:23 UTC". */
function instant(iso: string): string {
	return `${formatDate(iso, "datetime", "UTC", "en-GB")} UTC`;
}

/** A state as a glyph and its word. */
function StateMark({ state, compact = false }: { state: ProgrammeState; compact?: boolean }) {
	const v = STATE_VIEW[state];
	return (
		<span className="inline-flex items-baseline gap-2 whitespace-nowrap" style={{ color: v.ink }}>
			<span aria-hidden="true" style={mono}>
				{v.glyph}
			</span>
			<span className={compact ? "text-ui-xs uppercase" : "text-ui-sm uppercase"} style={{ ...mono, letterSpacing: "0.1em" }}>
				{v.word}
			</span>
		</span>
	);
}

/** The evidence links of a part or a cell; a piece that is not public is named, not linked. */
function EvidenceList({ evidence }: { evidence: ProgrammeEvidence[] }) {
	if (evidence.length === 0) return null;
	return (
		<ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0" aria-label="Evidence">
			{evidence.map((e) => (
				<li key={`${e.kind}:${e.label}`} className="text-ui-sm" style={mono}>
					<span className="text-text-tertiary uppercase" style={{ letterSpacing: "0.1em" }}>
						{e.kind}{" "}
					</span>
					{e.url === null ? (
						<span className="break-all text-text-secondary">{e.label}</span>
					) : (
						<a href={e.url} target="_blank" rel="noreferrer" className="break-all text-text-primary underline-offset-4 hover:underline">
							{e.label} ↗
						</a>
					)}
				</li>
			))}
		</ul>
	);
}

/** One verdict row inside a goal: a label, its state, the reason and the evidence. */
function Verdict({ label, state, reason, evidence }: { label: ReactNode; state: ProgrammeState; reason: string; evidence: ProgrammeEvidence[] }) {
	return (
		<div className="grid gap-1.5 py-3.5 md:grid-cols-[200px_minmax(0,1fr)] md:gap-6" style={{ borderTop: "1px solid var(--border-faint)" }}>
			<div className="flex flex-col gap-1">
				<span className="font-semibold text-text-primary">{label}</span>
				<StateMark state={state} compact />
			</div>
			<div className="min-w-0 text-ui-md text-text-secondary">
				<p className="m-0 break-words">
					<InlineText value={reason} />
				</p>
				<EvidenceList evidence={evidence} />
			</div>
		</div>
	);
}

/** The per-cloud goals as a real table: one row per goal, one column per cloud, each cell a link to its verdict. */
function Overview({ programme }: { programme: BetaProgramme }) {
	const rows = programme.predicates.filter((p) => p.perCloud);
	if (rows.length === 0 || programme.clouds.length === 0) return null;
	const th = { ...mono, fontWeight: 400, letterSpacing: "0.14em", padding: "12px 14px", background: "var(--surface)", borderBottom: "1px solid var(--border-faint)" };
	return (
		<div className="relative overflow-x-auto" style={{ border: "1px solid var(--border)" }}>
			<table className="w-full border-collapse text-left" style={{ minWidth: 160 + programme.clouds.length * 130 }}>
				<caption className="sr-only">The goals checked on every cloud, and where each cloud stands</caption>
				<thead>
					<tr>
						<th scope="col" className="text-ui-xs text-text-tertiary uppercase" style={th}>
							Goal
						</th>
						{programme.clouds.map((c) => (
							<th key={c} scope="col" className="text-ui-xs text-text-tertiary uppercase" style={th}>
								{cloudName(c)}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((p) => (
						<tr key={p.id}>
							<th scope="row" className="text-ui-md font-semibold text-text-primary" style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-faint)", textAlign: "left" }}>
								<a href={`#${goalAnchor(p.id)}`} className="text-text-primary no-underline hover:underline">
									<span style={mono}>{p.id}</span> {goalCopy(p).title}
								</a>
							</th>
							{p.cells.map((cell) => (
								<td key={cell.cloud} style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-faint)" }}>
									<a
										href={`#${goalAnchor(p.id, cell.cloud)}`}
										className="no-underline hover:underline"
										aria-label={`${p.id} on ${cloudName(cell.cloud)}: ${STATE_VIEW[cell.state].word}. Show why.`}
									>
										<StateMark state={cell.state} compact />
									</a>
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

/** One goal as a disclosure: closed it shows the state; open it shows every part and every cloud. */
function Goal({ p }: { p: ProgrammePredicate }) {
	const copy = goalCopy(p);
	return (
		<details id={goalAnchor(p.id)} className="group scroll-mt-24" style={{ borderBottom: "1px solid var(--border)" }}>
			<summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-5 gap-y-1.5 py-5 [&::-webkit-details-marker]:hidden">
				<span aria-hidden="true" className="w-4 text-text-tertiary transition-transform group-open:rotate-90" style={mono}>
					›
				</span>
				<span className="w-8 text-ui-sm text-text-tertiary" style={mono}>
					{p.id}
				</span>
				<span className="min-w-0 flex-[1_1_320px]">
					<span className="block text-ui-xl text-text-primary" style={{ ...disp, fontWeight: 600, letterSpacing: "-0.015em" }}>
						{copy.title}
					</span>
					{copy.detail && <span className="block text-ui-md text-text-secondary">{copy.detail}</span>}
				</span>
				<StateMark state={p.state} />
			</summary>
			<div className="pb-6 pl-[60px] max-[640px]:pl-0">
				<p className="m-0 mb-3 text-ui-sm text-text-tertiary">
					Defined as: <span className="text-text-secondary">{p.title}</span>
				</p>
				{p.perCloud && (
					<div className="mb-4">
						<p className="m-0 mb-1" style={eyebrow}>
							By cloud
						</p>
						{p.cells.map((cell) => (
							<details key={cell.cloud} id={goalAnchor(p.id, cell.cloud)} className="group/cloud scroll-mt-24" style={{ borderTop: "1px solid var(--border-faint)" }}>
								<summary className="flex cursor-pointer list-none items-baseline gap-4 py-3 [&::-webkit-details-marker]:hidden">
									<span aria-hidden="true" className="w-3 text-text-tertiary transition-transform group-open/cloud:rotate-90" style={mono}>
										›
									</span>
									<span className="w-[140px] font-semibold text-text-primary">{cloudName(cell.cloud)}</span>
									<StateMark state={cell.state} compact />
								</summary>
								<div className="pb-3.5 pl-7 text-ui-md text-text-secondary">
									<p className="m-0 break-words">
										<InlineText value={cell.reason} />
									</p>
									<EvidenceList evidence={cell.evidence} />
								</div>
							</details>
						))}
					</div>
				)}
				<p className="m-0 mb-1" style={eyebrow}>
					{p.perCloud ? "Every check" : "Checks"}
				</p>
				{p.parts.map((part) => (
					<Verdict key={part.label} label={part.label} state={part.state} reason={part.reason} evidence={part.evidence} />
				))}
			</div>
		</details>
	);
}

/** The whole programme: when it was checked, the overview table and every goal. */
export function BetaProgrammeView({ programme, live }: { programme: BetaProgramme; live: boolean }) {
	const met = programme.predicates.filter((p) => p.state === "met").length;
	const total = programme.predicates.length;
	return (
		<>
			<section aria-label="When this was checked" className="pb-10">
				<Wrap>
					<div className="flex flex-wrap items-end justify-between gap-6 py-5" style={{ borderTop: "1px solid var(--text-primary)", borderBottom: "1px solid var(--border)" }}>
						<div className="flex flex-col gap-2">
							<p className="m-0" style={eyebrow}>
								Alethia 1.0 Beta 1
							</p>
							<p className="m-0 text-display-sm text-text-primary" style={{ ...disp, fontWeight: 600, letterSpacing: "var(--tracking-display)" }}>
								{met} of {total} goals met
							</p>
							<div aria-hidden="true" className="grid w-full max-w-[360px] gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
								{programme.predicates.map((p) => (
									<span key={p.id} style={{ height: 8, background: p.state === "met" ? "var(--text-primary)" : "var(--border-strong)" }} />
								))}
							</div>
						</div>
						<dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ui-sm" style={mono}>
							<dt className="text-text-tertiary">Checked</dt>
							<dd className="m-0 text-text-primary">{programme.derivedAt === null ? "No snapshot: every age limit is not measured" : instant(programme.derivedAt)}</dd>
							<dt className="text-text-tertiary">Published</dt>
							<dd className="m-0 text-text-secondary">{instant(programme.publishedAt)}</dd>
							<dt className="text-text-tertiary">Evidence at</dt>
							<dd className="m-0">
								<a
									href={`https://github.com/${programme.repository}/tree/${programme.commit}`}
									target="_blank"
									rel="noreferrer"
									className="text-text-secondary underline-offset-4 hover:text-text-primary hover:underline"
								>
									{programme.commit.slice(0, 12)} ↗
								</a>
							</dd>
						</dl>
					</div>
					{!live && (
						<p role="status" className="m-0 mt-3 text-ui-sm text-text-secondary">
							The live check could not be read just now, so this is the last copy the site keeps. It may be behind.
						</p>
					)}
					<p className="m-0 mt-4 max-w-[72ch] text-ui-md text-text-secondary">
						A script checks each goal against evidence in the public repository, every hour and after each nightly test run.
						Nobody types a verdict. <em>Not measured</em> counts as not met: it means the check cannot read what it needs yet.{" "}
						<a href={programme.definitionUrl} target="_blank" rel="noreferrer" className="text-text-primary underline-offset-4 hover:underline">
							How each goal is defined ↗
						</a>
						{programme.runUrl !== null && (
							<>
								{" · "}
								<a href={programme.runUrl} target="_blank" rel="noreferrer" className="text-text-primary underline-offset-4 hover:underline">
									The run that checked it ↗
								</a>
							</>
						)}
					</p>
				</Wrap>
			</section>

			<section aria-labelledby="beta-by-cloud" className="pb-14">
				<Wrap>
					<h2 id="beta-by-cloud" className="m-0 mb-4 text-ui-lg text-text-primary" style={{ ...disp, fontWeight: 600 }}>
						Cloud by cloud
					</h2>
					<Overview programme={programme} />
				</Wrap>
			</section>

			<section aria-labelledby="beta-goals" className="pb-20 max-[640px]:pb-14">
				<Wrap>
					<h2 id="beta-goals" className="m-0 pb-3 text-ui-lg text-text-primary" style={{ ...disp, fontWeight: 600, borderBottom: "1px solid var(--text-primary)" }}>
						Every goal, and why
					</h2>
					{programme.predicates.map((p) => (
						<Goal key={p.id} p={p} />
					))}
					{programme.integrityFailures.length > 0 && (
						<details className="mt-8" style={{ border: "1px solid var(--border)" }}>
							<summary className="cursor-pointer px-5 py-3.5 text-ui-md text-text-secondary">
								{programme.integrityFailures.length} {programme.integrityFailures.length === 1 ? "piece" : "pieces"} of evidence could not be judged
							</summary>
							<ul className="m-0 list-none px-5 pb-4">
								{programme.integrityFailures.map((f) => (
									<li key={f} className="py-1.5 text-ui-sm break-words text-text-secondary" style={{ borderTop: "1px solid var(--border-faint)" }}>
										<InlineText value={f} />
									</li>
								))}
							</ul>
						</details>
					)}
				</Wrap>
			</section>
		</>
	);
}
