// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { AlethiaLockup, AlethiaMark } from "@repo/brand/lockup";
import { SiteShell } from "@/components/site/site-shell";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { StatusBadge } from "@repo/ui/status-badge";
import { BRAND_STATUS } from "@repo/brand/status";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

/** The page title and description, in the visitor's language. */
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("brand.meta");
	return { title: t("title"), description: t("description") };
}

/** Inline code in a translated sentence: `<mono>…</mono>` (and `mono2`, `mono3` for later runs). */
const MONO = {
	mono: (chunks: ReactNode) => <span className="font-mono">{chunks}</span>,
	mono2: (chunks: ReactNode) => <span className="font-mono">{chunks}</span>,
	mono3: (chunks: ReactNode) => <span className="font-mono">{chunks}</span>,
};

// Read from the ramp, never copied. A brand reference that hard-codes its own
// hexes is the one page guaranteed not to notice when a token moves.
const GRAYS = [
	["Paper", "var(--gray-0)"],
	["Mist", "var(--gray-100)"],
	["Graphite", "var(--gray-600)"],
	["Carbon", "var(--gray-900)"],
	["Ink", "var(--gray-1050)"],
] as const;

/**
 * The three typefaces. `role` and `sample` are keys in `brand.typography`, or null where the text is
 * not translated: the brand tagline and a technical value read the same in every language.
 */
const TYPE_SAMPLES = [
	{
		name: "Space Grotesk",
		role: "displayRole",
		className: "font-[family-name:var(--font-space-grotesk)]",
		sample: null,
		fixedSample: "Truth, brought into focus.",
	},
	{
		name: "Geist",
		role: "interfaceRole",
		className: "font-sans",
		sample: "interfaceSample",
		fixedSample: null,
	},
	{
		name: "Geist Mono",
		role: "dataRole",
		className: "font-mono",
		sample: null,
		fixedSample: "EKS · eu-west-1 · v1.31",
	},
] as const;

/** Public, review-safe presentation of Alethia's interim identity system. */
export default async function BrandPage() {
	const t = await getTranslations("brand");
	const locale = await getLocale();
	// English reads the status straight from @repo/brand, which owns it; another language reads the
	// catalogue's translation of the same two sentences.
	const status = locale === "en" ? BRAND_STATUS : { label: t("status.label"), note: t("status.note") };
	return (
		<SiteShell>
			<>
				<section className="relative overflow-hidden border-b border-border">
					<div className="ah-grid-bg" aria-hidden="true" />
					<div className="relative mx-auto max-w-6xl px-6 py-28 sm:py-36">
						<p className="vx-eyebrow">{t("hero.eyebrow")}</p>
						<h1 className="mt-7 max-w-4xl font-[family-name:var(--font-space-grotesk)] text-5xl font-semibold tracking-[-0.055em] sm:text-7xl">
							Truth, brought
							<br />
							into focus.
						</h1>
						<p className="mt-8 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
							{t("hero.lede")}
						</p>
						<div className="mt-10 inline-flex items-center gap-3 border border-border-strong bg-surface px-4 py-3">
							<span className="size-2 rounded-full border border-foreground bg-transparent" />
							<span className="font-mono text-[11px] uppercase tracking-[0.14em]">
								{status.label}
							</span>
						</div>
					</div>
				</section>

				<BrandSection eyebrow={t("identity.eyebrow")} title={t("identity.title")}>
					<div className="grid overflow-hidden border border-border lg:grid-cols-2">
						<div className="relative grid min-h-96 place-items-center border-b border-border bg-surface-sunken p-12 lg:border-r lg:border-b-0">
							<div
								className="absolute inset-0 opacity-60"
								style={{
									backgroundImage:
										"linear-gradient(var(--border-faint) 1px, transparent 1px), linear-gradient(90deg, var(--border-faint) 1px, transparent 1px)",
									backgroundSize: "32px 32px",
								}}
							/>
							<AlethiaMark
								className="relative size-48 text-foreground"
								aria-label={t("identity.markLabel")}
							/>
							<span className="absolute top-4 left-4 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
								{t("identity.grid")}
							</span>
						</div>
						<div className="flex flex-col justify-between p-8 sm:p-12">
							<div>
								<p className="vx-eyebrow">{t("identity.pointEyebrow")}</p>
								<p className="mt-5 text-lg leading-8 text-muted-foreground">
									{t("identity.pointBody")}
								</p>
							</div>
							<dl className="mt-12 grid grid-cols-2 gap-px border border-border bg-border">
								<Metric term={t("identity.clearSpace")} value={t("identity.clearSpaceValue")} />
								<Metric term={t("identity.minimumMark")} value="16 px" />
								<Metric term={t("identity.stroke")} value="2.4 / 32" />
								<Metric term={t("identity.ink")} value="currentColor" />
							</dl>
						</div>
					</div>
				</BrandSection>

				<BrandSection eyebrow={t("lockups.eyebrow")} title={t("lockups.title")}>
					<div className="grid gap-4 md:grid-cols-2">
						<LogoField label={t("lockups.companyDark")} dark>
							<AlethiaLockup size={38} />
						</LogoField>
						<LogoField label={t("lockups.companyLight")}>
							<AlethiaLockup size={38} />
						</LogoField>
						<LogoField label={t("lockups.productDark")} dark>
							<AlethiaLockup tag="none" size={30} />
						</LogoField>
						<LogoField label={t("lockups.productClearSpace")} dark>
							<div className="border border-dashed border-[var(--gray-800)] p-8">
								<AlethiaMark className="size-20" />
							</div>
						</LogoField>
						<LogoField label={t("lockups.appIcon")}>
							<div className="grid size-32 place-items-center rounded-[28px] bg-[var(--gray-1000)]">
								<AlethiaMark className="size-20 text-[var(--gray-0)]" />
							</div>
						</LogoField>
					</div>
					<div className="mt-5 border border-border bg-surface p-5">
						<p className="text-sm leading-6 text-muted-foreground">
							<strong className="font-medium text-foreground">{t("lockups.interim")}</strong>{" "}
							{status.note} {t("lockups.downloads")}
						</p>
					</div>
				</BrandSection>

				<BrandSection eyebrow={t("typography.eyebrow")} title={t("typography.title")}>
					<div className="divide-y divide-border border-y border-border">
						{TYPE_SAMPLES.map((font) => (
							<div
								key={font.name}
								className="grid gap-5 py-8 md:grid-cols-[220px_1fr] md:items-baseline"
							>
								<div>
									<p className="text-sm font-medium">{font.name}</p>
									<p className="mt-1 text-xs text-muted-foreground">{t(`typography.${font.role}`)}</p>
								</div>
								<p
									className={`${font.className} text-2xl tracking-tight sm:text-4xl`}
								>
									{font.sample ? t(`typography.${font.sample}`) : font.fixedSample}
								</p>
							</div>
						))}
					</div>
				</BrandSection>

				<BrandSection eyebrow={t("color.eyebrow")} title={t("color.title")}>
					<p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
						{t("color.body")}
					</p>
					<div className="mt-10 grid grid-cols-2 border-t border-l border-border sm:grid-cols-5">
						{GRAYS.map(([name, color]) => (
							<div key={name} className="border-r border-b border-border">
								<div className="aspect-square border-b border-border" style={{ background: color }} />
								<div className="bg-surface p-4">
									<p className="text-sm font-medium">{name}</p>
									<p className="mt-1 font-mono text-[10px] text-muted-foreground">
										{color}
									</p>
								</div>
							</div>
						))}
					</div>
					<div className="mt-6 border border-border p-6 sm:p-8">
						<p className="vx-eyebrow">{t("color.exceptionEyebrow")}</p>
						<p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
							{t("color.exceptionMarks")}
						</p>
						<p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
							{t("color.exceptionBlue")}
						</p>
					</div>
				</BrandSection>

				<BrandSection eyebrow={t("interface.eyebrow")} title={t("interface.title")}>
					<div className="grid gap-px border border-border bg-border md:grid-cols-3">
						<SystemCard number="4 px" title={t("interface.spacingTitle")}>
							{t("interface.spacingBody")}
						</SystemCard>
						<SystemCard number="1 px" title={t("interface.bordersTitle")}>
							{t("interface.bordersBody")}
						</SystemCard>
						<SystemCard number="80–480 ms" title={t("interface.motionTitle")}>
							{t("interface.motionBody")}
						</SystemCard>
						<SystemCard number="2–6 px" title={t("interface.radiiTitle")}>
							{t("interface.radiiBody")}
						</SystemCard>
						<SystemCard number="3 px" title={t("interface.focusTitle")}>
							{t("interface.focusBody")}
						</SystemCard>
						<SystemCard number={t("interface.hueValue")} title={t("interface.statusTitle")}>
							{t("interface.statusBody")}
						</SystemCard>
					</div>
				</BrandSection>

				<BrandSection eyebrow={t("voice.eyebrow")} title={t("voice.title")}>
					<div className="grid gap-4 md:grid-cols-2">
						<VoiceCard title={t("voice.writeTitle")}>{t("voice.writeBody")}</VoiceCard>
						<VoiceCard title={t("voice.avoidTitle")} muted>
							{t("voice.avoidBody")}
						</VoiceCard>
						<VoiceCard title={t("voice.caseTitle")}>{t("voice.caseBody")}</VoiceCard>
						<VoiceCard title={t("voice.valuesTitle")}>
							<span className="font-mono">EKS · eu-west-1 · v1.31</span>
						</VoiceCard>
					</div>
				</BrandSection>

				<BrandSection eyebrow={t("motion.eyebrow")} title={t("motion.title")}>
					<p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
						{t.rich("motion.intro", MONO)}
					</p>

					<div className="mt-10 flex flex-wrap items-center gap-6">
						<Button size="lg">{t("motion.startFree")}</Button>
						<Button size="lg" variant="outline">
							{t("motion.readDocs")}
						</Button>
						<Button size="sm" variant="secondary">
							{t("motion.secondary")}
						</Button>
						<Button size="xs" variant="outline">
							{t("motion.extraSmall")}
						</Button>
						<span className="vx-clamp vx-clamp--tight inline-flex items-center px-3 py-1.5 text-xs">
							{t("motion.navItem")}
						</span>
						<span
							className="vx-clamp vx-clamp--tight vx-clamp--held inline-flex items-center px-3 py-1.5 text-xs"
							title={t("motion.heldTitle")}
						>
							{t("motion.navItemHeld")}
						</span>
						<StatusBadge status="live" label={t("motion.live")} />
					</div>

					<div className="mt-10 grid gap-4 sm:grid-cols-3">
						<Card interactive className="p-5">
							<p className="vx-eyebrow">{t("motion.cardEyebrow")}</p>
							<p className="mt-2 text-sm text-muted-foreground">
								{t("motion.cardBody")}
							</p>
						</Card>
						<Card className="p-5">
							<p className="vx-eyebrow">{t("motion.staticEyebrow")}</p>
							<p className="mt-2 text-sm text-muted-foreground">
								{t("motion.staticBody")}
							</p>
						</Card>
						<label className="vx-clamp vx-clamp--tight flex items-center rounded-sm border border-input bg-transparent px-3 py-2">
							<input
								className="w-full bg-transparent text-sm outline-none"
								placeholder={t("motion.fieldPlaceholder")}
							/>
						</label>
					</div>

					<dl className="mt-12 grid gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-4">
						<Metric term={t("motion.reach")} value="scale 1.06 → 1" />
						<Metric term={t("motion.clamp")} value="120ms · --ease" />
						<Metric term={t("motion.settle")} value="260ms · --ease-out" />
						<Metric term={t("motion.press")} value="0.994 · --ease-press" />
					</dl>

					<div className="mt-12 grid gap-8 sm:grid-cols-2">
						<div>
							<p className="vx-eyebrow">{t("motion.clampsEyebrow")}</p>
							<p className="mt-3 text-sm leading-relaxed text-muted-foreground">
								{t.rich("motion.clampsBody", MONO)}
							</p>
						</div>
						<div>
							<p className="vx-eyebrow">{t("motion.stillEyebrow")}</p>
							<p className="mt-3 text-sm leading-relaxed text-muted-foreground">
								{t("motion.stillBody")}
							</p>
						</div>
					</div>

					<p className="mt-8 max-w-2xl text-xs leading-relaxed text-muted-foreground">
						{t.rich("motion.footnote", MONO)}
					</p>
				</BrandSection>
			</>
		</SiteShell>
	);
}

/** Section frame shared across the public brand reference. */
function BrandSection({
	eyebrow,
	title,
	children,
}: {
	eyebrow: string;
	title: string;
	children: React.ReactNode;
}) {
	return (
		<section className="border-b border-border">
			<div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
				<p className="vx-eyebrow">{eyebrow}</p>
				<h2 className="mt-5 font-[family-name:var(--font-space-grotesk)] text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">
					{title}
				</h2>
				<div className="mt-12">{children}</div>
			</div>
		</section>
	);
}

/** One construction metric. */
function Metric({ term, value }: { term: string; value: string }) {
	return (
		<div className="bg-background p-4">
			<dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
				{term}
			</dt>
			<dd className="mt-2 text-sm">{value}</dd>
		</div>
	);
}

/**
 * Light or dark specimen field for a logo treatment. The field, not the lockup, carries the ink:
 * `.ah-mark` (brand tokens.css, unlayered) sets `color: currentColor`, which outranks any Tailwind
 * colour utility put on the lockup itself, so the lockup must inherit its colour from here. Each
 * field is fixed to its own ground and ink, so it reads the same in the light and the dark site
 * theme; its label uses the matching secondary ink (gray-700 on paper, gray-500 on ink, both above
 * 4.5:1), never an alpha.
 */
function LogoField({
	label,
	dark = false,
	children,
}: {
	label: string;
	dark?: boolean;
	children: React.ReactNode;
}) {
	return (
		<div
			className={`relative grid min-h-72 place-items-center border border-border p-10 ${
				dark ? "bg-[var(--gray-1050)] text-[var(--gray-0)]" : "bg-[var(--gray-0)] text-[var(--gray-1050)]"
			}`}
		>
			<p
				className={`absolute top-4 left-4 font-mono text-[9px] uppercase tracking-[0.14em] ${
					dark ? "text-[var(--gray-500)]" : "text-[var(--gray-700)]"
				}`}
			>
				{label}
			</p>
			{children}
		</div>
	);
}

/** Compact design-system principle card. */
function SystemCard({
	number,
	title,
	children,
}: {
	number: string;
	title: string;
	children: React.ReactNode;
}) {
	return (
		<article className="min-h-64 bg-background p-7">
			<p className="font-mono text-2xl">{number}</p>
			<h3 className="mt-10 text-base font-semibold">{title}</h3>
			<p className="mt-3 text-sm leading-6 text-muted-foreground">{children}</p>
		</article>
	);
}

/** Brand voice example card. */
function VoiceCard({
	title,
	children,
	muted = false,
}: {
	title: string;
	children: React.ReactNode;
	muted?: boolean;
}) {
	return (
		<article
			className={`border p-7 ${muted ? "border-dashed border-border" : "border-border bg-surface"}`}
		>
			<p className="vx-eyebrow">{title}</p>
			<p
				className={`mt-7 text-xl leading-8 ${muted ? "text-muted-foreground line-through decoration-1" : "text-foreground"}`}
			>
				{children}
			</p>
		</article>
	);
}
