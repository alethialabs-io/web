// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { CSSProperties } from "react";
import { disp, mono } from "@repo/brand/site-primitives";
import { componentChips, releaseDate, releaseLabel, type Release } from "@/lib/releases";
import { countGoals, goalCountLabel, GOAL_STATE_LABELS, type GoalState, type NextRelease } from "@/lib/releases/goals";
import { inlineRuns } from "@/lib/releases/text";
import { numeralScale } from "@/lib/releases/version";

/**
 * The pieces the release surfaces share: the home page's Releases block, /releases and the post
 * page. All server components, grayscale only, sized from the `text-ui-*` and `text-display-*`
 * rungs except the release numeral, which is a graphic and has no rung.
 */

/** The faint 24px grid the release numeral sits on. */
export const GRID_BACKDROP: CSSProperties = {
	backgroundColor: "var(--surface-sunken)",
	backgroundImage:
		"linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
	backgroundSize: "24px 24px",
	backgroundPosition: "-1px -1px",
};

/** A frontmatter string with its `backticked` runs set in mono. */
export function InlineText({ value }: { value: string }) {
	return (
		<>
			{inlineRuns(value).map((run, i) =>
				run.code ? (
					<code key={i} className="text-text-primary" style={{ ...mono, background: "var(--surface-sunken)", padding: "1px 5px" }}>
						{run.text}
					</code>
				) : (
					<span key={i}>{run.text}</span>
				),
			)}
		</>
	);
}

/**
 * The release's short form drawn as a graphic, in the display face, very large: "EA 3", "Beta 1".
 * `size` is the size a three-character form takes; a longer one is drawn smaller to keep the width.
 */
export function Numeral({ version, size, muted }: { version: string; size: string; muted?: boolean }) {
	const { short } = releaseLabel(version);
	return (
		<span
			aria-hidden="true"
			style={{
				...disp,
				fontWeight: 500,
				fontSize: `calc(${size} * ${numeralScale(short.length)})`,
				whiteSpace: "nowrap",
				lineHeight: 0.8,
				letterSpacing: "-0.06em",
				color: muted ? "var(--text-secondary)" : "var(--text-primary)",
			}}
		>
			{number}
		</span>
	);
}

/** One small bordered mono label: "CLI 0.15.0". */
function Chip({ children, onSurface }: { children: string; onSurface?: boolean }) {
	return (
		<span
			className="text-ui-xs text-text-secondary"
			style={{ ...mono, border: "1px solid var(--border-strong)", padding: "2px 8px", background: onSurface ? "var(--surface)" : undefined }}
		>
			{children}
		</span>
	);
}

/**
 * The component versions a release contains, as plain chips. `console` adds the hosted console
 * first, which has no version of its own: it is the release.
 */
export function ComponentChips({
	components,
	console: withConsole,
	onSurface,
	vertical,
}: {
	components: Release["components"];
	console?: boolean;
	onSurface?: boolean;
	vertical?: boolean;
}) {
	const chips = componentChips(components);
	return (
		<span className={vertical ? "flex flex-col items-end gap-1.5" : "flex flex-wrap gap-1.5"}>
			{withConsole && <Chip onSurface={onSurface}>Console</Chip>}
			{chips.map((c) => (
				<Chip key={c.component} onSurface={onSurface}>{`${c.name} ${c.version.replace(/^v/, "")}`}</Chip>
			))}
		</span>
	);
}

/**
 * The goals as a segmented bar, one segment per goal, met segments in full ink. Decorative: the
 * count beside it is the text a screen reader reads.
 */
export function GoalBar({ goals, height }: { goals: NextRelease["goals"]; height: number }) {
	return (
		<div aria-hidden="true" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${goals.length}, minmax(0, 1fr))` }}>
			{goals.map((g) => (
				<span key={g.id} style={{ height, background: g.state === "met" ? "var(--text-primary)" : "var(--border-strong)" }} />
			))}
		</div>
	);
}

/** "2 of 9 goals met" for the next release. */
export function nextReleaseCount(next: NextRelease): string {
	return goalCountLabel(countGoals(next.goals));
}

/** "Last checked 3 Dec 2026": when the goals' states were last evaluated. A check date, not a launch date. */
export function lastChecked(next: NextRelease): string {
	return `Last checked ${releaseDate(next.checkedAt)}`;
}

/** Not measured is drawn as not met: it is not met, and the reader cannot act on the difference. */
const GOAL_GLYPHS: Record<GoalState, { glyph: string; color: string }> = {
	met: { glyph: "●", color: "var(--text-primary)" },
	"not-met": { glyph: "○", color: "var(--text-tertiary)" },
	"not-measured": { glyph: "○", color: "var(--text-tertiary)" },
};

/** The goals of the next release, each with its state as a glyph and as words, and a link to its evidence. */
export function GoalList({ goals, evidenceUrl }: { goals: NextRelease["goals"]; evidenceUrl: string }) {
	return (
		<ul className="m-0 grid list-none grid-cols-1 p-0 md:grid-cols-2">
			{goals.map((g) => {
				const { glyph, color } = GOAL_GLYPHS[g.state];
				return (
					<li key={g.id} className="flex gap-3.5 px-7 py-[18px] max-[640px]:px-5" style={{ borderBottom: "1px solid var(--border-faint)" }}>
						<span aria-hidden="true" className="w-[18px] shrink-0" style={{ ...mono, color }}>
							{glyph}
						</span>
						<span className="flex min-w-0 flex-1 flex-col gap-0.5">
							<span className="font-semibold text-text-primary">{g.title}</span>
							<span className="text-ui-md text-text-secondary">{g.detail}</span>
							<span className="flex flex-wrap gap-3 text-ui-xs text-text-tertiary uppercase" style={{ ...mono, letterSpacing: "0.12em" }}>
								<span>{GOAL_STATE_LABELS[g.state]}</span>
								<a
									href={evidenceUrl}
									target="_blank"
									rel="noreferrer"
									aria-label={`Evidence for ${g.id}, ${g.title}`}
									className="text-text-tertiary no-underline hover:text-text-primary hover:underline"
								>
									{g.id} evidence ↗
								</a>
							</span>
						</span>
					</li>
				);
			})}
		</ul>
	);
}
