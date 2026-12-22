// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslations } from "next-intl";
import { TRACE_REQUEST, TRACE_STEPS } from "@/components/landing/enterprise/content";

/**
 * The steps reveal one after another, CSS only. Every class is `motion-safe:`, so under
 * `prefers-reduced-motion` no animation is attached at all and each step is simply there — the
 * delay set inline below then has nothing to delay. (The site-wide reduced-motion rule in
 * globals.css shortens durations but leaves delays alone, which is why this does not lean on it.)
 */
const REVEAL =
	"motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:fill-mode-both motion-safe:animation-duration-500";

/** The pause between two steps of the reveal, in milliseconds. */
const STEP_MS = 220;

/** The three columns every step shares: marker, label, value. */
const ROW = "grid grid-cols-[22px_88px_minmax(0,1fr)] gap-2.5 sm:grid-cols-[22px_110px_minmax(0,1fr)]";

/**
 * One access decision traced end to end, rendered in the hero on a raised card: the request,
 * the identity provider's group, the role it maps to, the grant that allows it, the policy that
 * denies it, and the verdict. The footer says the decision is on the record.
 *
 * A `<figure>` with a visible caption, and the steps are an ordered list, so a screen reader hears
 * the same sequence a sighted reader sees. Effects are told by shape (● allow, ○ deny), never hue.
 */
export function DecisionTrace() {
	const t = useTranslations("enterprise.trace");
	return (
		<figure className="m-0 min-w-0 border border-border-strong bg-surface shadow-[var(--shadow-md)]">
			<div className="flex items-center justify-between border-b border-border px-4 py-3 font-mono text-ui-xs tracking-[0.14em] text-text-secondary uppercase">
				<figcaption>{t("caption")}</figcaption>
				<span className="inline-flex items-center gap-2">
					{/* `.ah-pulse` (brand tokens) stops pulsing under prefers-reduced-motion. */}
					<span aria-hidden="true" className="ah-pulse" />
					{t("live")}
				</span>
			</div>
			<p className="m-0 px-4 pt-5 pb-2 font-mono text-ui-md text-text-primary">
				<span className="text-text-secondary">{t("request")}</span> {TRACE_REQUEST.who} →{" "}
				<span className="font-semibold">{TRACE_REQUEST.action}</span> {TRACE_REQUEST.target}
			</p>
			<ol className="m-0 flex list-none flex-col px-4 pt-2 pb-4 font-mono text-ui-sm text-text-primary">
				{TRACE_STEPS.map((s, i) => (
					<li
						key={s.key}
						className={`${ROW} border-b border-dashed border-border py-2.5 ${REVEAL}`}
						style={{ animationDelay: `${i * STEP_MS}ms` }}
					>
						<span className="text-text-tertiary">{s.n}</span>
						<span className="tracking-[0.08em] text-text-secondary uppercase">{t(`steps.${s.key}.label`)}</span>
						<span className="min-w-0 break-words">
							{s.value}
							{s.note && (
								<span className="text-text-secondary">
									{" "}
									· {s.key === "identity" || s.key === "role" ? t(`steps.${s.key}.note`) : s.note}
								</span>
							)}
						</span>
					</li>
				))}
				<li
					className={`${ROW} items-center pt-3.5 pb-1.5 ${REVEAL}`}
					style={{ animationDelay: `${TRACE_STEPS.length * STEP_MS + 120}ms` }}
				>
					<span className="text-text-tertiary">=</span>
					<span className="tracking-[0.08em] text-text-secondary uppercase">{t("decision")}</span>
					<span>
						<strong className="inline-block border border-text-primary px-2.5 py-1 font-medium tracking-[0.1em] text-text-primary uppercase">
							{t("verdict")}
						</strong>
					</span>
				</li>
			</ol>
			<div className="flex flex-wrap justify-between gap-3 border-t border-border px-4 py-3 font-mono text-ui-xs text-text-secondary">
				<span>{t("recorded")}</span>
				<span>{t("onRecord")}</span>
			</div>
		</figure>
	);
}
