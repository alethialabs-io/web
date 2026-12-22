// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { disp, eyebrow, Wrap } from "@repo/brand/site-primitives";
import { ActionLink, Actions } from "@/components/landing/editorial";
import { DecisionTrace } from "@/components/landing/enterprise/decision-trace";
import { Pillars } from "@/components/landing/enterprise/pillars";
import {
	ACCESS_DOCS,
	CONTACT,
	ENTERPRISE,
	PILOT,
	PRO,
	QUESTIONS,
	catalogLineIn,
	compareRows,
} from "@/components/landing/enterprise/content";

/**
 * The enterprise page, to the signed-off design (release canvas, `Enterprise.dc.html`): a hero
 * with one access decision traced end to end, why it matters as three auditor questions, four
 * pillars that each SHOW their point, what changes from Pro, how a pilot runs, and a close. What the
 * page claims lives in `content.ts`, which says where it is narrower than the mock.
 *
 * The page follows the site theme like every other page reachable from home: light by default,
 * dark only when the visitor's site theme is dark. No section forces `.dark` (founder, 2026-12-22:
 * a page that turns dark mid-site reads as a different product). The hero and the close are set off
 * by the blueprint grid and a sunken surface, both from the theme's own tokens.
 */

/** A blueprint grid over a band, in the theme's strong border ink. Decorative. */
function BandGrid() {
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none absolute inset-0"
			style={{
				backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
				backgroundSize: "32px 32px",
				opacity: 0.6,
			}}
		/>
	);
}

/** A full-bleed band on the sunken surface, with the blueprint grid; it follows the site theme. */
function Band({ children, label, className = "" }: { children: ReactNode; label: string; className?: string }) {
	return (
		<section aria-label={label} className={`relative overflow-hidden border-b border-border bg-surface-sunken text-text-primary ${className}`}>
			<BandGrid />
			<div className="relative">{children}</div>
		</section>
	);
}

/** A section's mono eyebrow and display heading. */
function SectionHead({ label, title, id, className = "" }: { label: string; title: string; id: string; className?: string }) {
	return (
		<>
			<p style={{ ...eyebrow, marginBottom: 14 }}>{label}</p>
			<h2
				id={id}
				className={`m-0 font-semibold text-text-primary ${className}`}
				style={{ ...disp, lineHeight: 1.1, letterSpacing: "var(--tracking-display)", textWrap: "balance" }}
			>
				{title}
			</h2>
		</>
	);
}

/** The hero: the statement and the two actions, beside the decision trace. */
function Hero() {
	const t = useTranslations("enterprise.hero");
	return (
		<Band label={t("eyebrow")}>
			<Wrap>
				<div className="grid items-center gap-14 pt-[88px] pb-24 lg:grid-cols-2 max-[640px]:gap-10 max-[640px]:pt-14 max-[640px]:pb-16">
					<div className="flex min-w-0 flex-col gap-6">
						<p style={{ ...eyebrow, color: "var(--text-secondary)" }}>{t("eyebrow")}</p>
						<h1
							className="m-0 text-display-lg font-semibold text-text-primary"
							style={{ ...disp, lineHeight: 1.02, letterSpacing: "var(--tracking-display)", textWrap: "balance" }}
						>
							{t("title")}
						</h1>
						<p className="m-0 max-w-[46ch] text-ui-xl leading-relaxed text-text-secondary">
							{t("lede")}
						</p>
						<Actions>
							<ActionLink link={{ label: t("talk"), href: CONTACT }} />
							<ActionLink variant="outline" link={{ label: t("pilot"), href: CONTACT }} />
						</Actions>
					</div>
					<DecisionTrace />
				</div>
			</Wrap>
		</Band>
	);
}

/** Why it matters: one heading, then three auditor questions in ruled columns. */
function WhyItMatters() {
	const t = useTranslations("enterprise.why");
	return (
		<section aria-labelledby="enterprise-why" className="pt-24 pb-8 max-[640px]:pt-14">
			<Wrap>
				<SectionHead
					id="enterprise-why"
					label={t("label")}
					title={t("title")}
					className="mb-12 max-w-[26ch] text-display-md"
				/>
				<div className="grid grid-cols-1 border-t border-text-primary md:grid-cols-3">
					{QUESTIONS.map((q, i) => (
						<div
							key={q.key}
							className={`flex flex-col gap-3.5 py-7 md:px-7 ${i === 0 ? "md:pl-0" : ""} ${i === QUESTIONS.length - 1 ? "md:pr-0" : "md:border-r md:border-border"} ${i > 0 ? "border-t border-border md:border-t-0" : ""}`}
						>
							<h3 className="m-0 text-display-xs font-semibold text-text-primary" style={disp}>
								{t(`questions.${q.key}.q`)}
							</h3>
							<p className="m-0 text-ui-lg leading-relaxed text-text-secondary">{t(`questions.${q.key}.a`)}</p>
						</div>
					))}
				</div>
			</Wrap>
		</section>
	);
}

/** One cell's catalog lines, one per line. */
function Lines({ lines }: { lines: string[] }) {
	return (
		<ul className="m-0 flex list-none flex-col gap-1 p-0">
			{lines.map((l) => (
				<li key={l}>{l}</li>
			))}
		</ul>
	);
}

/**
 * What changes from Pro: a real table, built from the plan catalog by `compareRows`, so the
 * Enterprise column is the catalog's own wording. The Enterprise column is inked to carry the eye.
 */
function ProToEnterprise() {
	const t = useTranslations("enterprise.compare");
	const rows = compareRows();
	const line = catalogLineIn(useLocale());
	const proName = PRO?.name ?? "Pro";
	const cell = "px-5 py-3.5 align-top";
	const names = { pro: proName, enterprise: ENTERPRISE.name };
	return (
		<section aria-labelledby="enterprise-compare" className="pt-12 pb-16 max-[640px]:pt-6">
			<Wrap>
				<SectionHead
					id="enterprise-compare"
					label={t("label", names)}
					title={t("title", names)}
					className="mb-8 text-display-sm"
				/>
				{/* `relative` keeps the sr-only caption inside the scroll box on a phone. */}
				<div className="relative overflow-x-auto border border-border bg-surface">
					<table className="w-full min-w-[640px] border-collapse text-left text-ui-lg">
						<caption className="sr-only">
							{t("caption", names)}
						</caption>
						<thead>
							<tr>
								<th scope="col" className={`${cell} w-[28%] font-mono text-ui-xs font-medium tracking-[0.14em] text-text-tertiary uppercase`}>
									{t("area")}
								</th>
								<th scope="col" className={`${cell} w-[34%] text-ui-xl font-semibold text-text-primary`} style={disp}>
									{proName}
								</th>
								<th scope="col" className={`${cell} w-[38%] bg-ink text-ink-foreground`}>
									<span className="block text-ui-xl font-semibold" style={disp}>
										{ENTERPRISE.name}
									</span>
									<span className="block font-mono text-ui-xs font-normal tracking-[0.08em]">{t("plus", names)}</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{rows.map((r) => (
								<tr key={r.key} className="border-t border-border">
									<th scope="row" className={`${cell} font-medium text-text-primary`}>
										{t(`areas.${r.key}`)}
									</th>
									<td className={`${cell} text-text-secondary`}>
										<Lines lines={r.proKey ? [t(`pro.${r.proKey}`)] : r.pro.map(line)} />
									</td>
									<td className={`${cell} bg-surface-muted text-text-primary`}>
										<Lines lines={r.enterprise.map(line)} />
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Wrap>
		</section>
	);
}

/** How a pilot runs: the promise on the left, three large numbered steps on the right. */
function Pilot() {
	const t = useTranslations("enterprise.pilot");
	return (
		<section aria-labelledby="enterprise-pilot" className="pt-8 pb-24 max-[640px]:pb-14">
			<Wrap>
				<div className="grid gap-12 border-t border-text-primary pt-10 lg:grid-cols-[1fr_2fr]">
					<div>
						<SectionHead id="enterprise-pilot" label={t("label")} title={t("title")} className="text-display-sm" />
					</div>
					<ol className="m-0 grid list-none grid-cols-1 p-0 md:grid-cols-3">
						{PILOT.map((s, i) => (
							<li
								key={s.key}
								className={`flex flex-col gap-2.5 py-5 md:py-0 ${i === 0 ? "md:pr-6" : "border-t border-border md:border-t-0 md:border-l md:px-6"} ${i === PILOT.length - 1 ? "md:pr-0" : ""}`}
							>
								<span aria-hidden="true" className="text-display-md leading-none font-medium text-text-primary" style={disp}>
									{i + 1}
								</span>
								<h3 className="m-0 text-ui-xl font-semibold text-text-primary">{t(`steps.${s.key}.title`)}</h3>
								<p className="m-0 text-ui-lg leading-relaxed text-text-secondary">{t(`steps.${s.key}.body`)}</p>
							</li>
						))}
					</ol>
				</div>
			</Wrap>
		</section>
	);
}

/** The close: the headline, the one action, how we answer, and the docs for the curious. */
function Closing() {
	const t = useTranslations("enterprise.close");
	return (
		<Band label={t("label")} className="border-t border-b-0">
			<Wrap>
				<div className="flex flex-wrap items-end justify-between gap-8 py-[88px] max-[640px]:py-14">
					<h2
						className="m-0 max-w-[18ch] text-display-lg font-semibold text-text-primary"
						style={{ ...disp, lineHeight: 1.04, letterSpacing: "var(--tracking-display)", textWrap: "balance" }}
					>
						{t("title")}
					</h2>
					<div className="flex flex-col items-start gap-3">
						<ActionLink link={{ label: t("talk"), href: CONTACT }} />
						<span className="text-ui-md text-text-secondary">{t("reply")}</span>
						<a
							href={ACCESS_DOCS}
							target="_blank"
							rel="noreferrer"
							className="text-ui-md text-text-secondary underline-offset-4 hover:text-text-primary hover:underline"
						>
							{t("docs")}
						</a>
					</div>
				</div>
			</Wrap>
		</Band>
	);
}

/** Enterprise page body, in order. */
export function EnterpriseSections() {
	return (
		<>
			<Hero />
			<WhyItMatters />
			<Pillars />
			<ProToEnterprise />
			<Pilot />
			<Closing />
		</>
	);
}
