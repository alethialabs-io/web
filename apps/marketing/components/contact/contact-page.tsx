// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { headers } from "next/headers";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { LEGAL_ENTITY } from "@repo/legal/entity";
import { SiteShell } from "@repo/brand/site-shell";
import { disp, eyebrow, mono, Wrap } from "@repo/brand/site-primitives";
import { SALES_MAIL, visitorCountry, type ContactTopic } from "@/lib/validations/contact.schema";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { ContactForm } from "./contact-form";

/**
 * The direct addresses the rail lists, in the order a reader looks for them.
 * Security and privacy have their own inboxes so a vulnerability report or a
 * data request never queues behind a sales thread; the addresses come from the
 * same `LEGAL_ENTITY` record the legal pages read.
 */
const DIRECT_ADDRESSES: { address: string; purpose: "sales" | "security" | "privacy" }[] = [
	{ address: SALES_MAIL, purpose: "sales" },
	{ address: LEGAL_ENTITY.securityEmail, purpose: "security" },
	{ address: LEGAL_ENTITY.privacyEmail, purpose: "privacy" },
];

/** The rail beside the form: eyebrow and language switch, headline, one sentence, and the direct addresses. */
function LeftRail() {
	const t = useTranslations("contact.page");
	return (
		<div>
			<div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
				<span style={{ ...mono, fontSize: 11, color: "var(--text-disabled)", letterSpacing: "0.1em" }}>
					—
				</span>
				<span style={eyebrow}>{t("eyebrow")}</span>
				<LanguageSwitch className="ml-auto" />
			</div>
			<h1
				style={{
					...disp,
					fontSize: "clamp(32px, 5vw, 44px)",
					fontWeight: 600,
					letterSpacing: "var(--tracking-display)",
					lineHeight: 1.05,
					margin: "0 0 18px",
					color: "var(--text-primary)",
				}}
			>
				{t("title")}
			</h1>
			<p
				style={{
					fontSize: 16.5,
					color: "var(--text-secondary)",
					lineHeight: 1.55,
					margin: "0 0 36px",
					maxWidth: 440,
				}}
			>
				{t.rich("intro", {
					sales: (chunks) => (
						<a href="/contact/sales" style={{ color: "var(--text-primary)", textDecoration: "underline", textUnderlineOffset: 2 }}>
							{chunks}
						</a>
					),
				})}
			</p>
			<p className="vx-eyebrow" style={{ margin: "0 0 4px" }}>
				{t("direct")}
			</p>
			<ul style={{ listStyle: "none", margin: 0, padding: 0, borderTop: "1px solid var(--border)" }}>
				{DIRECT_ADDRESSES.map(({ address, purpose }) => (
					<li
						key={address}
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 4,
							padding: "14px 0",
							borderBottom: "1px solid var(--border)",
						}}
					>
						<a
							href={`mailto:${address}`}
							style={{ ...mono, fontSize: 13, color: "var(--text-primary)", overflowWrap: "anywhere" }}
						>
							{address}
						</a>
						<span style={{ fontSize: 12.5, color: "var(--text-tertiary)" }}>{t(`purpose.${purpose}`)}</span>
					</li>
				))}
			</ul>
		</div>
	);
}

/**
 * The contact page body: the rail on the left and the sticky form on the right.
 * `topic` is the form's preset, from `?topic=`. The form is keyed on it so a client-side
 * navigation between two presets re-seeds the form instead of keeping the old one.
 */
export function ContactSection({ topic, country }: { topic: ContactTopic; country?: string }) {
	return (
		<section style={{ position: "relative", overflow: "hidden", borderBottom: "1px solid var(--border)" }}>
			<div className="ah-grid-bg" />
			<Wrap style={{ position: "relative", paddingBlock: "64px 80px" }}>
				<div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.92fr_1fr] lg:gap-16 lg:items-start">
					<LeftRail />
					<div className="min-w-0 lg:sticky lg:top-[86px]">
						<ContactForm key={topic} topic={topic} defaultCountry={country} showTopic />
					</div>
				</div>
			</Wrap>
		</section>
	);
}

/** The metadata of the contact page, in the visitor's language. */
export async function contactMetadata(): Promise<Metadata> {
	const t = await getTranslations("contact.meta");
	return { title: t("title"), description: t("description"), alternates: { canonical: "/contact" } };
}

/**
 * The whole contact route — the shared site chrome around {@link ContactSection}.
 * Enterprise has its own form at `/contact/sales` (#8257).
 */
export async function ContactPage({ topic }: { topic: ContactTopic }) {
	// Open the country field on the visitor's own country rather than on Bulgaria for everyone.
	const country = visitorCountry((await headers()).get("cf-ipcountry"));
	return (
		<SiteShell>
			<ContactSection topic={topic} country={country} />
		</SiteShell>
	);
}
