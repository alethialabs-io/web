"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import Link from "next/link";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@repo/ui/button";
import { Badge } from "@repo/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/table";
import { Accordion, AccordionContent, AccordionHeader, AccordionItem, AccordionTrigger } from "@repo/ui/accordion";
import { Input } from "@repo/ui/input";
import { cn } from "@repo/ui/utils";
import {
	disp,
	eyebrow,
	Icon,
	mono,
	Wrap,
} from "@repo/brand/site-primitives";
import { PageClose } from "@repo/brand/site-sections";
import {
	type CatalogLocale,
	formatSeatPrice,
	localizeAiPlan,
	localizePlan,
	monthlyPriceLabel,
	PAID_AI_PLANS,
	type PaidAvailabilityCopy,
	paidAvailabilityCopy,
	PLAN_CATALOG,
	type LaunchWording,
	type PlanId,
	type PriceByCurrency,
	type SupportedCurrency,
} from "@repo/plan-catalog";
import { formatDate } from "@repo/format";
import type { PaidMarketCell } from "@repo/legal/commerce";
import { openMarketSummary, RELEASE_STAGE } from "@repo/legal/launch";
import { splitPriceLabel } from "@/lib/billing/price-label";
import { JsonLd } from "@/components/seo/json-ld";
import { faqStructuredData } from "@/lib/seo/structured-data";
import { EU_CONSUMER_VAT_PERCENT, eurConsumerPrice } from "@/lib/billing/consumer-vat";
import type { PaidAvailability } from "@/lib/billing/paid-availability";
import type { Messages } from "@/i18n/messages";

/** Every "talk to us" path on the site is the one contact form. */
const CONTACT_ENTERPRISE = "/contact/sales";
const CONTACT_DEMO = "/contact?topic=demo";

/** A call to action's label, by its key in the `pricing.cta` catalogue. */
type CtaLabel = keyof Messages["pricing"]["cta"];

interface Cta {
	label: CtaLabel;
	href: string;
	variant: "default" | "outline";
}

/**
 * One CTA per tier. Enterprise used to carry two ("Get a demo" + "Request trial"),
 * which made its column a different shape from the other two and asked the visitor
 * to choose twice. It goes to the contact form with the enterprise topic preset.
 *
 * The trial link carries the page's `currency` through sign-up to the console's `/start`, which
 * charges it after checking it against the live Stripe prices: the buyer pays in the currency
 * they read the price in. (A declared EU consumer is billed in EUR with VAT; Checkout shows that
 * amount, with a note, before payment.)
 */
function ctaFor(plan: PlanId, currency: SupportedCurrency): Cta {
	switch (plan) {
		case "community":
			return { label: "startProvisioning", href: "/signup", variant: "outline" };
		case "pro":
			return {
				// Solid ink, not the retired blue. Emphasis comes from the column tint
				// and the POPULAR badge.
				label: "startTrial",
				href: `/signup?next=${encodeURIComponent(`/start?plan=pro&trial=1&currency=${currency}`)}`,
				variant: "default",
			};
		case "enterprise":
			return { label: "contact", href: CONTACT_ENTERPRISE, variant: "outline" };
		default:
			return { label: "getStarted", href: "/signup", variant: "outline" };
	}
}

/**
 * The launch date as a calendar day in `locale`, e.g. `15 Feb 2027`, `15.02.2027 г.`. Pinned to UTC: the date is a day, not an
 * instant, and an unpinned zone would let a visitor west of Greenwich read the day before.
 */
function formatLaunchDay(locale: CatalogLocale): (isoDate: string) => string {
	return (isoDate) => formatDate(isoDate, "date", "UTC", locale === "bg" ? "bg-BG" : "en-GB");
}

/**
 * The stage name and the open markets, from `@repo/legal/launch` — the only words this page uses
 * for the commercial stage (EA-4, #7326), in the page's language. The markets are derived from the
 * open cells the server passed (`paidAvailability`), so the sentence changes by itself when a cell
 * opens.
 */
function launchWording(locale: CatalogLocale, openCells: readonly PaidMarketCell[]): LaunchWording {
	return { stage: RELEASE_STAGE, openMarkets: openMarketSummary(openCells, locale) };
}

/** The page's language as the plan catalog names it; anything unknown reads as English. */
function catalogLocale(locale: string): CatalogLocale {
	return locale === "bg" ? "bg" : "en";
}

/** The workspace plans with their words in `locale` (ids, prices and numbers are unchanged). */
function plansIn(locale: CatalogLocale): (typeof PLAN_CATALOG)[number][] {
	return PLAN_CATALOG.map((plan) => localizePlan(plan, locale));
}

/** A feature line the catalog marks as not yet available, in either language. */
function isComingSoon(item: string): boolean {
	return item.includes("(coming soon)") || item.includes("(очаквайте скоро)");
}

/* ============ Hero ============ */
/**
 * Two lines, left, and nothing else — no rail, no lede, no CTAs, no footnote.
 * The tier box is a few hundred pixels below and is the actual call to action;
 * a second one above it was competing with it. The badge is the stage name, `RELEASE_STAGE`.
 */
function PricingOpen() {
	const t = useTranslations("pricing.hero");
	return (
		<section className="pt-[112px] pb-14 max-[640px]:pt-[80px]">
			<Wrap>
				<Badge variant="outline" className="vx-badge-mono mb-6">
					{RELEASE_STAGE}
				</Badge>
				<h1
					className="vx-display-in font-grotesk text-display-md font-bold leading-display tracking-display text-text-primary"
					style={{ margin: 0, maxWidth: "16ch" }}
				>
					<span>{t("line1")}</span>
					<span>{t("line2")}</span>
				</h1>
			</Wrap>
		</section>
	);
}

/* ============ Tiers ============ */
/**
 * One column of the tier box.
 *
 * Feature rows come from `plan.included`, flattened — NOT `plan.highlights`.
 * `highlights` is 3 / 4 / 5 items across the three plans, which gives ragged
 * columns; `included` flattens to exactly 6 for Hobby and 6 for Pro, and 12 for
 * Enterprise, so one `slice` squares them off.
 *
 * The `(coming soon)` filter is load-bearing, not cosmetic. The catalog's only
 * such entry is "SCIM provisioning (coming soon)", and it sits at index 4 of
 * Enterprise — inside the slice. `apps/docs/content/docs/reference/standards/scim-saml.mdx`
 * carries an explicit "Do not represent SCIM as available" callout: there is no
 * `/scim/v2` endpoint. Without this filter the page ships it as a feature.
 */
function TierColumn({
	plan,
	plans,
	priceLabel,
	consumerPrice,
	currency,
	paid,
	trial,
}: {
	plan: (typeof PLAN_CATALOG)[number];
	/** Every plan, in the page's language — for the name of the plan this one inherits from. */
	plans: readonly (typeof PLAN_CATALOG)[number][];
	priceLabel: string;
	/** The VAT-inclusive EUR price an EU consumer pays, or null when there is none to show. */
	consumerPrice: string | null;
	/** The page's one currency — carried into checkout so it is the one charged. */
	currency: SupportedCurrency;
	/** What the launch state says about buying a paid plan. */
	paid: PaidAvailabilityCopy;
	/** What it says about starting the trial — the same gate, read separately (decision M12). */
	trial: PaidAvailabilityCopy;
}) {
	const t = useTranslations("pricing");
	const popular = Boolean(plan.popular);
	const cta = ctaFor(plan.id, currency);
	// A plan with a Stripe price and no "talk to us" path is one a visitor buys (or trials) here,
	// so its call to action is only live while the launch state says so. Enterprise goes to the
	// contact form whatever the state is.
	const selfServe = plan.paid && plan.priceMonthly !== undefined;
	const ctaOff = selfServe && !trial.onSale;
	const { amount, suffix } = splitPriceLabel(priceLabel);
	const inheritsName = plan.inheritsFrom
		? plans.find((p) => p.id === plan.inheritsFrom)?.name
		: undefined;
	const rows = plan.included
		.flatMap((group) => group.items)
		.filter((item) => !isComingSoon(item))
		.slice(0, 6);
	return (
		<div className={cn("flex flex-col px-7 py-8", popular && "bg-surface-muted")}>
			<div className="flex items-center justify-between">
				<span style={{ ...disp, fontSize: 17, fontWeight: 600, color: "var(--text-primary)" }}>
					{plan.name}
				</span>
				{popular && (
					<Badge variant="outline" className="vx-badge-mono">
						{t("tier.popular")}
					</Badge>
				)}
			</div>

			<div className="mt-7 flex items-baseline gap-1.5">
				<span
					className="font-grotesk font-bold tracking-display text-text-primary"
					style={{ fontSize: 44, lineHeight: 1 }}
				>
					{amount}
				</span>
				{suffix && <span className="text-[12px] text-text-tertiary">{suffix}</span>}
			</div>
			{selfServe && consumerPrice && (
				<p className="mt-2 text-ui-sm text-text-tertiary">
					{consumerPrice}
					{suffix ? ` ${suffix}` : ""} {t("tier.consumerVat", { percent: EU_CONSUMER_VAT_PERCENT })}
				</p>
			)}
			{selfServe && paid.notice && (
				<p className="mt-3 text-ui-sm text-text-secondary">{paid.notice}</p>
			)}

			<p className="mt-5 min-h-[38px] max-w-[26ch] text-[13px] leading-[1.5] text-text-tertiary">
				{plan.tagline}
			</p>

			<hr className="my-7 border-0 border-t border-border-faint" />
			<p className="text-[12px] text-text-tertiary">
				{inheritsName ? t("tier.inherits", { plan: inheritsName }) : t("tier.includes")}
			</p>

			<ul className="mt-4 m-0 list-none space-y-3 p-0">
				{rows.map((row) => (
					<li key={row} className="flex items-start gap-2.5">
						<span className="mt-0.5 shrink-0 text-text-primary">
							<Icon k="check" size={14} sw={2.2} />
						</span>
						<span className="text-[13px] leading-[1.4] text-text-secondary">{row}</span>
					</li>
				))}
			</ul>

			{/* Pinned so all three CTAs share one baseline whatever the row count. */}
			<div className="mt-auto pt-9">
				{ctaOff ? (
					// The trial call to action stays (decision M12), switched off with the reason
					// beside it. A disabled LINK still navigates, so this is a plain button.
					<Button
						size="sm"
						variant={cta.variant}
						className="w-full"
						disabled
						aria-describedby={`${plan.id}-availability`}
					>
						{t(`cta.${cta.label}`)}
					</Button>
				) : (
					<Button
						size="sm"
						variant={cta.variant}
						className="w-full"
						nativeButton={false}
						render={<Link href={cta.href} />}
					>
						{t(`cta.${cta.label}`)}
					</Button>
				)}
				{ctaOff && trial.notice && (
					<p id={`${plan.id}-availability`} className="sr-only">
						{trial.notice}
					</p>
				)}
			</div>
		</div>
	);
}

/**
 * The three tiers as ONE bordered box split by vertical hairlines, rather than
 * three detached cards with a gap between them. The hairline is how every other
 * surface in this system separates things; three floating cards with their own
 * borders, shadows and raised fills were the odd one out.
 */
function TierBox({
	teamPriceLabel,
	teamConsumerPrice,
	currency,
	paid,
	trial,
}: {
	teamPriceLabel: string;
	teamConsumerPrice: string | null;
	currency: SupportedCurrency;
	paid: PaidAvailabilityCopy;
	trial: PaidAvailabilityCopy;
}) {
	const t = useTranslations("pricing");
	const plans = plansIn(catalogLocale(useLocale()));
	return (
		<section className="pb-[96px]">
			<Wrap>
				<div style={{ border: "1px solid var(--border)", background: "var(--surface)" }}>
					<div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
						{plans.map((plan) => (
							<TierColumn
								key={plan.id}
								plan={plan}
								plans={plans}
								priceLabel={plan.id === "pro" ? teamPriceLabel : plan.priceLabel}
								consumerPrice={plan.id === "pro" ? teamConsumerPrice : consumerPriceIn(currency, plan.priceMonthly)}
								currency={currency}
								paid={paid}
								trial={trial}
							/>
						))}
					</div>
				</div>
				<AiAddOns currency={currency} paid={paid} />
				<p className="mt-6 text-[12.5px] leading-[1.6] text-text-tertiary">
					{t("tier.footnote")} {paid.proBilling}{" "}
					{t("tax.line", { percent: EU_CONSUMER_VAT_PERCENT })}
					{currency === "usd" ? ` ${t("tax.eurForEuConsumers")}` : ""}
				</p>
			</Wrap>
		</section>
	);
}

/**
 * The AI add-ons, priced from `AI_PLAN_CATALOG` in the page's one currency. AI is a separate
 * product from the workspace plan, so it is one line under the tier box rather than a fourth
 * column, and it carries the same launch notice as Pro: it is sold behind the same gate.
 */
function AiAddOns({
	currency,
	paid,
}: {
	currency: SupportedCurrency;
	paid: PaidAvailabilityCopy;
}) {
	const t = useTranslations("pricing.aiAddOns");
	const locale = catalogLocale(useLocale());
	return (
		<div
			className="flex flex-wrap items-baseline gap-x-8 gap-y-2 px-7 py-5"
			style={{ border: "1px solid var(--border)", borderTop: 0, background: "var(--surface)" }}
		>
			<span style={{ ...eyebrow, fontSize: 9 }}>{t("label")}</span>
			{PAID_AI_PLANS.map((entry) => {
				const tier = localizeAiPlan(entry, locale);
				const consumerPrice = consumerPriceIn(currency, tier.priceMonthly);
				return (
				<span key={tier.id} className="flex items-baseline gap-2">
					<span className="text-ui-md font-semibold text-text-primary">{tier.name}</span>
					<span className="font-mono text-ui-sm text-text-secondary">
						{monthlyPriceLabel(tier, currency, locale)}
					</span>
					{consumerPrice && (
						<span className="text-ui-sm text-text-tertiary">
							{t("consumerPrice", { price: consumerPrice, percent: EU_CONSUMER_VAT_PERCENT })}
						</span>
					)}
				</span>
				);
			})}
			<span className="text-ui-sm text-text-tertiary">
				{paid.notice ? `${paid.notice}. ${paid.aiBilling}` : paid.aiBilling}
			</span>
		</div>
	);
}

/* ============ Comparison matrix (verified rows only) ============ */
type MatrixCatalogue = Messages["pricing"]["matrix"];
/** A group's heading, a row's feature, a cell's words — each by its key in `pricing.matrix`. */
type MatrixGroupKey = keyof MatrixCatalogue["groups"];
type MatrixRowKey = keyof MatrixCatalogue["rows"];
type MatrixTextKey = keyof MatrixCatalogue["values"];
/** A cell: included / not included, a bare number, or words from the catalogue. */
type MatrixValue = boolean | number | MatrixTextKey;
interface MatrixGroup {
	label: MatrixGroupKey;
	rows: [MatrixRowKey, MatrixValue, MatrixValue, MatrixValue][];
}

// Columns: Hobby (community) · Pro (id `team`) · Enterprise. Values are substantiated by
// PLAN_CATALOG.included + enforced entitlements (plan_max_concurrency = 2/8/∞).
const MATRIX: MatrixGroup[] = [
	{
		label: "platform",
		rows: [
			["multiCloud", true, true, true],
			["designer", true, true, true],
			["gitops", true, true, true],
			["zeroTrust", true, true, true],
			["projects", "unlimited", "unlimited", "unlimited"],
		],
	},
	{
		label: "collaboration",
		rows: [
			["orgsTeams", false, true, true],
			["builtInRoles", true, true, true],
			["customRoles", false, false, true],
			["auditLog", false, false, true],
			["sso", false, false, true],
		],
	},
	{
		label: "scale",
		rows: [["concurrentJobs", 2, 8, "unlimited"]],
	},
	{
		label: "ai",
		rows: [["aiAgent", true, true, true]],
	},
	{
		label: "support",
		rows: [
			// Hobby was "Self-hosted" while its CTA is the hosted signup. It is both.
			["deployment", "hostedSelfHosted", "hosted", "hostedSelfManaged"],
			["support", "community", "standard", "dedicated"],
		],
	},
];

const POP_COL = 1; // Pro (id `team`), 0-based among the 3 plans

/** One matrix cell — check / dash / text. */
function MatrixCell({ value, head }: { value: MatrixValue; head: boolean }) {
	const t = useTranslations("pricing.matrix.values");
	if (value === true) {
		return (
			<span style={{ display: "grid", placeItems: "center", color: "var(--text-primary)" }}>
				<Icon k="check" size={15} sw={2.2} />
			</span>
		);
	}
	if (value === false) {
		return <span style={{ display: "block", textAlign: "center", color: "var(--text-disabled)", fontSize: 14 }}>—</span>;
	}
	return (
		<span
			className="text-[10.5px] md:text-[11.5px]"
			style={{ display: "block", textAlign: "center", ...mono, color: head ? "var(--text-primary)" : "var(--text-secondary)" }}
		>
			{typeof value === "number" ? value : t(value)}
		</span>
	);
}

/**
 * Plan comparison, as a real table.
 *
 * It was a stack of nested `display:grid` divs — no `<table>`, no `<th scope>`, no
 * row/column association — so a screen reader was handed an undifferentiated run of
 * text with no way to tell which cell belonged to which plan. There was not a single
 * `<table>` element in the whole marketing app. The Pro column stays tinted, and the
 * group headers keep their spacer cells so the tint runs unbroken down the column.
 */
function Matrix({
	teamPriceLabel,
	teamConsumerPrice,
	currency,
	query,
	onQuery,
}: {
	teamPriceLabel: string;
	teamConsumerPrice: string | null;
	currency: SupportedCurrency;
	query: string;
	onQuery: (q: string) => void;
}) {
	const t = useTranslations("pricing.matrix");
	const plans = plansIn(catalogLocale(useLocale()));
	// The search reads the feature names the visitor sees, in the language they are shown in.
	const q = query.trim().toLowerCase();
	const groups = q
		? MATRIX.map((g) => ({ ...g, rows: g.rows.filter((r) => t(`rows.${r[0]}`).toLowerCase().includes(q)) })).filter(
				(g) => g.rows.length > 0,
			)
		: MATRIX;
	const matchCount = groups.reduce((n, g) => n + g.rows.length, 0);
	const colClass = (i: number): string => (i === POP_COL ? "bg-surface-muted" : "");
	const priceFor = (id: PlanId, fallback: string): string => (id === "pro" ? teamPriceLabel : fallback);
	// The header column is narrow, so the VAT-inclusive figure drops "for EU consumers" here; the
	// tier box and its tax line, above this table, say whom it is for.
	const consumerPriceFor = (p: (typeof PLAN_CATALOG)[number]): string | null =>
		p.id === "pro" ? teamConsumerPrice : p.paid ? consumerPriceIn(currency, p.priceMonthly) : null;
	return (
		<section style={{ padding: "72px 0", borderTop: "1px solid var(--border)" }}>
			<Wrap>
				<h2
					className="font-grotesk text-display-sm font-bold tracking-display text-text-primary"
					style={{ margin: "0 0 24px", lineHeight: 1.05 }}
				>
					{t("heading")}
				</h2>
				<div className="mb-5 max-w-[300px]">
					<Input
						type="search"
						value={query}
						onChange={(e) => onQuery(e.target.value)}
						placeholder={t("searchPlaceholder")}
						aria-label={t("searchLabel")}
						className="h-9 rounded-sm border-border-strong bg-surface-sunken text-[13px]"
					/>
					{/* The count is announced rather than shown: a sighted user sees rows
					    disappear, and without this a screen-reader user gets nothing. */}
					<p aria-live="polite" className="sr-only">
						{t("matches", { count: matchCount })}
					</p>
				</div>
				{/* `overflow-clip`, not `overflow-hidden`: both round the corners, but
				    `hidden` makes this box a scroll container, which would trap the
				    sticky header below. `clip` does not, so the header sticks to the page. */}
				<div className="overflow-clip rounded-lg border border-border bg-surface">
					{/* No `scroll` and no min-width — that pair was the cause of both
					    scrollbars. `scroll` made the wrapper `overflow-x: auto`, which per spec
					    forces `overflow-y: auto` too, and every row's clamp marks are a box
					    `--cl-gap` outside the row, resting at `--cl-reach` scale — so the
					    wrapper overflowed on both axes and scrolled both ways even on a wide
					    screen. The default wrapper clips instead and scrolls nothing.
					    It fits a 375px phone without scrolling: below `md` the cells lose most
					    of their padding and the values drop a size, and the feature column
					    wraps — anywhere, as a last resort — so the three plan columns always
					    get their full width and none of them is clipped. */}
					<Table>
						<caption className="sr-only">
							{t("caption")}
						</caption>
						{/* Sticky against the page, below the site header: the header is the
						    frame inset, a 1px top pad, a 62px row and a 1px rule. */}
						<TableHeader className="sticky top-[calc(var(--frame-inset)+64px)] z-[var(--z-sticky-head)]">
							<TableRow className="border-border bg-surface-muted hover:bg-surface-muted">
								<TableHead scope="col" className="px-2 py-4 md:px-[18px]">
									<span style={{ ...eyebrow, fontSize: 9 }}>{t("plan")}</span>
								</TableHead>
								{plans.map((p, i) => (
									<TableHead
										key={p.id}
										scope="col"
										className={cn("border-l border-border-faint px-1.5 py-3.5 text-center whitespace-normal md:px-3", colClass(i))}
									>
										<span className="text-[13px] md:text-[14px]" style={{ ...disp, fontWeight: 600, color: "var(--text-primary)" }}>
											{p.name}
										</span>
										<span style={{ ...mono, fontSize: 10, color: "var(--text-tertiary)", display: "block", marginTop: 3 }}>
											{priceFor(p.id, p.priceLabel)}
										</span>
										{consumerPriceFor(p) && (
											<span style={{ ...mono, fontSize: 10, color: "var(--text-tertiary)", display: "block", marginTop: 2 }}>
												{consumerPriceFor(p)} {t("consumerVat", { percent: EU_CONSUMER_VAT_PERCENT })}
											</span>
										)}
									</TableHead>
								))}
							</TableRow>
						</TableHeader>
						{groups.map((group) => (
							<TableBody key={group.label}>
								<TableRow className="border-border-faint bg-surface-sunken hover:bg-surface-sunken">
									<TableHead scope="colgroup" className="px-2 py-2.5 whitespace-normal md:px-[18px]">
										<span style={{ ...eyebrow, fontSize: 9 }}>{t(`groups.${group.label}`)}</span>
									</TableHead>
									{/* Spacer cells, not a colspan: the popular column's tint has to
									    run through the group header or it breaks into stripes. */}
									{plans.map((p, i) => (
										<td key={p.id} className={cn("border-l border-border-faint", colClass(i))} />
									))}
								</TableRow>
								{group.rows.map((row) => (
									<TableRow key={row[0]} className="border-border-faint">
										<TableHead
											scope="row"
											className="px-2 py-[11px] text-[12px] font-normal whitespace-normal text-text-secondary max-md:[overflow-wrap:anywhere] md:px-[18px] md:text-[12.5px]"
										>
											{t(`rows.${row[0]}`)}
										</TableHead>
										{[1, 2, 3].map((c) => (
											<TableCell key={c} className={cn("border-l border-border-faint px-1.5 py-[11px] whitespace-normal md:px-3", colClass(c - 1))}>
												<MatrixCell value={row[c as 1 | 2 | 3]} head={c - 1 === POP_COL} />
											</TableCell>
										))}
									</TableRow>
								))}
							</TableBody>
						))}
					</Table>
				</div>
			</Wrap>
		</section>
	);
}

/* ============ Open-core line ============ */
/**
 * One line and one link. The star button and the feature list that used to sit
 * here live on /open-source, which is where a reader who cares about them goes.
 */
function OpenCore() {
	const t = useTranslations("pricing.openCore");
	return (
		<section className="py-14" style={{ borderTop: "1px solid var(--border)" }}>
			<Wrap>
				<p className="m-0 flex flex-wrap items-baseline gap-x-4 gap-y-2 text-ui-md text-text-secondary">
					<span>{t("line")}</span>
					<Link
						href="/open-source"
						className="vx-clamp vx-clamp--tight text-text-primary no-underline transition-colors hover:text-text-secondary"
					>
						{t("link")}
					</Link>
				</p>
			</Wrap>
		</section>
	);
}

/** One FAQ entry: a stable id (the accordion's value, the same in every language) and its words. */
interface FaqItem {
	id: string;
	q: string;
	a: string;
}

/**
 * The FAQ, in the visitor's language, with the billing answer taken from the launch state
 * (`paidAvailabilityCopy`).
 *
 * The tax answer is the tier box's tax line. How tax is shown: Alethia sells card purchases itself
 * (Stripe, from 1 Jan 2027), so listed prices are net and checkout adds the tax before payment. EU
 * consumers pay Bulgarian VAT, and the price including it sits under each self-serve price
 * (`eurConsumerPrice`); an EU business with a valid VAT number is reverse-charged.
 */
function useFaq(paid: PaidAvailabilityCopy): FaqItem[] {
	const t = useTranslations("pricing");
	return [
		{ id: "free", q: t("faq.freeQ"), a: t("faq.freeA") },
		{
			id: "seats",
			q: t("faq.seatsQ"),
			a: paid.notice
				? t("faq.seatsANotice", { proBilling: paid.proBilling, notice: paid.notice })
				: t("faq.seatsA", { proBilling: paid.proBilling }),
		},
		{ id: "tax", q: t("faq.taxQ"), a: t("tax.line", { percent: EU_CONSUMER_VAT_PERCENT }) },
		{ id: "self-host", q: t("faq.selfHostQ"), a: t("faq.selfHostA") },
		{ id: "credentials", q: t("faq.credentialsQ"), a: t("faq.credentialsA") },
	];
}

/**
 * Pricing FAQ.
 *
 * Was a static two-column grid with every answer always open — not a disclosure at
 * all, despite reading as one. It is a real accordion now, with the first question
 * open so the section still says something at a glance. The trigger holds its clamp
 * while its panel is open, straight off base-ui's `data-panel-open`.
 */
function Faq({ items }: { items: FaqItem[] }) {
	const t = useTranslations("pricing.faq");
	return (
		<section style={{ padding: "72px 0", borderTop: "1px solid var(--border)", background: "var(--surface-sunken)" }}>
			<JsonLd data={faqStructuredData(items)} />
			<Wrap>
				<h2
					className="font-grotesk text-display-sm font-bold tracking-display text-text-primary"
					style={{ margin: "0 0 24px", lineHeight: 1.05 }}
				>
					{t("heading")}
				</h2>
				<Accordion
					defaultValue={[items[0]?.id ?? ""]}
					className="overflow-hidden rounded-lg border border-border bg-surface"
				>
					{items.map((item) => (
						<AccordionItem key={item.id} value={item.id} className="border-b border-border-faint last:border-b-0">
							<AccordionHeader>
								<AccordionTrigger className="group flex w-full items-center justify-between gap-6 px-[22px] py-5 text-left">
									<span style={{ ...disp, fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>{item.q}</span>
									<span className="shrink-0 text-text-tertiary transition-transform duration-[var(--dur-2)] ease-[var(--ease)] group-data-[panel-open]:rotate-180">
										<Icon k="chev" size={15} />
									</span>
								</AccordionTrigger>
							</AccordionHeader>
							<AccordionContent>
								<p style={{ fontSize: 13.5, color: "var(--text-tertiary)", margin: 0, padding: "0 22px 20px", lineHeight: 1.6, maxWidth: 720 }}>
									{item.a}
								</p>
							</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
			</Wrap>
		</section>
	);
}

/* ============ Close ============ */
function PricingClose() {
	const t = useTranslations("pricing.close");
	return (
		<PageClose
			line={t("line")}
			ctas={[
				{ label: t("getStarted"), href: "/signup" },
				{ label: t("contact"), href: CONTACT_DEMO, variant: "outline" },
			]}
		/>
	);
}

/**
 * Pro's VAT-inclusive EUR price, from the catalog's EUR figure — but only while the EUR label the
 * page shows (read live from Stripe, catalog fallback) is that same figure. If the live Stripe
 * price ever differs from the catalog, a figure computed from the catalog would contradict the
 * price right above it, so the line is left out until the two agree again.
 */
function proConsumerPrice(shownEurLabel: string, locale: CatalogLocale): string | null {
	const pro = PLAN_CATALOG.find((p) => p.id === "pro");
	const eur = pro?.priceMonthly?.eur;
	if (eur == null || shownEurLabel !== formatSeatPrice(eur, "eur", "month", locale)) return null;
	return eurConsumerPrice(pro?.priceMonthly);
}

/**
 * The VAT-inclusive price an EU consumer pays, in the page's currency — EUR only. A USD page is
 * shown to visitors outside the EU/EEA, who are not EU consumers, and a EUR figure beside a USD
 * price would put two currencies on the page.
 */
function consumerPriceIn(currency: SupportedCurrency, price: PriceByCurrency | undefined): string | null {
	return currency === "eur" ? eurConsumerPrice(price) : null;
}

interface PricingProps {
	/** Pro (id `team`) per-seat label per currency, read live from Stripe (catalog fallback). */
	teamPrice: Record<SupportedCurrency, string>;
	/**
	 * The ONE currency the page shows, from the visitor's country (`pageCurrency` on the server):
	 * the same currency checkout charges. There is no currency switch.
	 */
	currency: SupportedCurrency;
	/**
	 * Whether paid plans and the trial can be started, and who can buy, from `paidAvailability()`.
	 * Computed on the SERVER and passed in: it reads the deployment's checkout switch, which a
	 * client bundle cannot see, and the date, which must be the server's so the HTML and the
	 * hydrated page agree.
	 */
	launch: PaidAvailability;
}

/**
 * Public pricing page body (between Header/Footer). Tiers come from PLAN_CATALOG — the
 * same source of truth as the in-app billing picker — so marketing never drifts from the
 * enforced entitlement ladder. Every price is in one currency, chosen from the visitor's region on
 * the server; there is no currency switch.
 *
 * Whether any of it can be bought is `paidAvailability()` (#6906): open, announced for a date, or
 * closed — open once the console's live checkout switch is on and `DIRECT_SALE_OPENS_ON` names a day that has come (no default day: unset is never on sale). The notice beside a paid price, the trial button's state, the billing footnote and the
 * FAQ's billing answer all come from `paidAvailabilityCopy`, so this page cannot word it
 * differently from the console's upgrade sheet.
 */
export function Pricing({ teamPrice, currency, launch }: PricingProps) {
	const [query, setQuery] = useState("");
	const teamPriceLabel = teamPrice[currency];
	const locale = catalogLocale(useLocale());
	const teamConsumerPrice = currency === "eur" ? proConsumerPrice(teamPrice.eur, locale) : null;
	const wording = launchWording(locale, launch.openCells);
	const paid = paidAvailabilityCopy(launch.paid, formatLaunchDay(locale), wording, locale);
	const trial = paidAvailabilityCopy(launch.trial, formatLaunchDay(locale), wording, locale);
	const faq = useFaq(paid);
	return (
		<div id="pricing">
			<PricingOpen />
			<TierBox
				teamPriceLabel={teamPriceLabel}
				teamConsumerPrice={teamConsumerPrice}
				currency={currency}
				paid={paid}
				trial={trial}
			/>
			<Matrix
				teamPriceLabel={teamPriceLabel}
				teamConsumerPrice={teamConsumerPrice}
				currency={currency}
				query={query}
				onQuery={setQuery}
			/>
			<OpenCore />
			<Faq items={faq} />
			<PricingClose />
		</div>
	);
}
