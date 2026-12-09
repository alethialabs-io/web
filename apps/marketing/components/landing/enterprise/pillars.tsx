// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { CSSProperties, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { disp, Wrap } from "@repo/brand/site-primitives";
import { GRANTS, LOG, PILLARS, type Pillar } from "@/components/landing/enterprise/content";

/**
 * The four pillars — Identity, Access, Record, Deployment — each a card with its own small
 * visual above the words, so the page shows what Enterprise does rather than only listing it.
 * Server components, no client JavaScript; every colour is a token, so the cards follow the theme.
 */

/** A faint blueprint grid behind a light visual, drawn in the theme's own border ink. */
const GRID: CSSProperties = {
	backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
	backgroundSize: "24px 24px",
};

/** The visual's frame: a fixed minimum height so the four cards line up, on a sunken surface. */
function VisualFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
	return (
		<div className={`flex min-h-[150px] items-center justify-center border-b border-border bg-surface-sunken p-6 ${className}`} style={GRID}>
			{children}
		</div>
	);
}

/** Identity: the identity provider's group becomes a role. */
function IdentityVisual() {
	const t = useTranslations("enterprise.visuals");
	return (
		<VisualFrame className="flex-wrap gap-3 font-mono text-ui-sm">
			<span className="border border-text-primary bg-surface px-3 py-2 text-text-primary">{t("idp")}</span>
			<span aria-hidden="true" className="text-text-secondary">→</span>
			<span className="border border-border-strong bg-surface px-3 py-2 text-text-primary">group: platform</span>
			<span aria-hidden="true" className="text-text-secondary">→</span>
			<span className="bg-ink px-3 py-2 text-ink-foreground">role: admin</span>
		</VisualFrame>
	);
}

/** Access: three grants as a real table, the deny row inverted because it wins. */
function AccessVisual() {
	const t = useTranslations("enterprise.visuals");
	return (
		<VisualFrame className="px-6 py-5">
			{/* `relative` keeps the sr-only caption inside the box (see TableBox in editorial.tsx). */}
			<div className="relative w-full overflow-x-auto">
				<table className="w-full border-collapse border border-border bg-surface text-left font-mono text-ui-sm">
					<caption className="sr-only">{t("grantsCaption")}</caption>
					<thead>
						<tr className="text-text-secondary">
							<th scope="col" className="px-2.5 py-1.5 font-medium">{t("who")}</th>
							<th scope="col" className="px-2.5 py-1.5 font-medium">{t("where")}</th>
							<th scope="col" className="px-2.5 py-1.5 font-medium">{t("effect")}</th>
						</tr>
					</thead>
					<tbody>
						{GRANTS.map((g) =>
							g.effect === "deny" ? (
								<tr key={g.who + g.where} className="border-t border-border bg-ink text-ink-foreground">
									<th scope="row" className="px-2.5 py-1.5 font-normal">{g.who}</th>
									<td className="px-2.5 py-1.5">{g.where}</td>
									<td className="px-2.5 py-1.5">{t("denyWins")}</td>
								</tr>
							) : (
								<tr key={g.who + g.where} className="border-t border-border-faint text-text-primary">
									<th scope="row" className="px-2.5 py-1.5 font-normal">{g.who}</th>
									<td className="px-2.5 py-1.5">{g.where}</td>
									<td className="px-2.5 py-1.5">{t("allow")}</td>
								</tr>
							),
						)}
					</tbody>
				</table>
			</div>
		</VisualFrame>
	);
}

/** Record: an example activity log, on a dark surface scoped with `.dark` so its tokens invert. */
function RecordVisual() {
	const t = useTranslations("enterprise.visuals");
	return (
		<div className="dark min-h-[150px] border-b border-border bg-background px-5 py-4 font-mono text-ui-sm leading-[1.9] text-text-primary">
			<ol aria-label={t("logLabel")} className="m-0 list-none p-0">
				{LOG.map((l) => (
					<li key={l.time} className="flex flex-wrap gap-x-2.5">
						<span className="text-text-secondary">{l.time}</span>
						<span>{l.action}</span>
						<span>{l.target}</span>
						<span className="text-text-secondary">{l.who}</span>
						{/* Only an apply's receipt is signed, so only it says so (`enterprise.visuals.outcome`). */}
						<span className="font-medium">{t(`outcome.${l.outcome}`)}</span>
					</li>
				))}
			</ol>
		</div>
	);
}

/** Deployment: the control plane, runners and clusters inside a dashed perimeter. */
function DeploymentVisual() {
	const t = useTranslations("enterprise.visuals");
	return (
		<VisualFrame>
			<div className="relative flex flex-wrap gap-2.5 border-[1.5px] border-dashed border-text-primary px-4 pt-6 pb-3.5 font-mono text-ui-sm">
				<span className="absolute -top-2.5 left-3 bg-surface-sunken px-1.5 text-ui-2xs tracking-[0.14em] text-text-primary uppercase">
					{t("perimeter")}
				</span>
				<span className="bg-ink px-2.5 py-1.5 text-ink-foreground">{t("controlPlane")}</span>
				<span className="border border-border-strong bg-surface px-2.5 py-1.5 text-text-primary">{t("runners")}</span>
				<span className="border border-border-strong bg-surface px-2.5 py-1.5 text-text-primary">{t("clusters")}</span>
			</div>
		</VisualFrame>
	);
}

/** The visual each pillar carries, by key. */
const VISUALS: Record<Pillar["key"], () => ReactNode> = {
	identity: IdentityVisual,
	access: AccessVisual,
	record: RecordVisual,
	deployment: DeploymentVisual,
};

/** One pillar card: the visual, then the numbered label, the title and the body. */
function PillarCard({ pillar }: { pillar: Pillar }) {
	const t = useTranslations("enterprise.pillars");
	const Visual = VISUALS[pillar.key];
	return (
		<article className="flex min-w-0 flex-col border border-border bg-surface">
			<Visual />
			<div className="flex flex-col gap-2.5 px-7 pt-6 pb-7 max-[640px]:px-5">
				<p className="m-0 font-mono text-ui-xs tracking-[0.14em] text-text-tertiary uppercase">
					{pillar.n} · {t(`${pillar.key}.label`)}
				</p>
				<h3 className="m-0 text-display-xs font-semibold text-text-primary" style={{ ...disp, letterSpacing: "var(--tracking-display)" }}>
					{t(`${pillar.key}.title`)}
				</h3>
				<p className="m-0 text-ui-lg leading-relaxed text-text-secondary">{t(`${pillar.key}.body`)}</p>
			</div>
		</article>
	);
}

/** The four pillars in a two-by-two grid; one column on a phone. */
export function Pillars() {
	const t = useTranslations("enterprise.pillars");
	return (
		<section aria-labelledby="enterprise-pillars" className="py-16 max-[640px]:py-10">
			<Wrap>
				<h2 id="enterprise-pillars" className="sr-only">
					{t("heading")}
				</h2>
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					{PILLARS.map((p) => (
						<PillarCard key={p.key} pillar={p} />
					))}
				</div>
			</Wrap>
		</section>
	);
}
