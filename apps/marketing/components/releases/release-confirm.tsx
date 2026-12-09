"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The page the release-email confirmation link opens. The token is in the URL fragment; the page reads
// it, takes it out of the address bar, and sends it to confirmReleaseEmails. Same shape as the
// contact-sales confirmation page (components/contact-sales/confirm-request.tsx).

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@repo/ui/button";
import { MarkLoader } from "@repo/brand/loader";
import { disp } from "@repo/brand/site-primitives";
import { confirmReleaseEmails } from "@/app/server/actions/releases";
import { tokenFromHash } from "@/lib/contact-sales/confirm";
import type { ReleaseConfirmOutcome } from "@/lib/releases/subscribe";

/** What the page shows: waiting for the answer, or the answer. */
type ConfirmView = { kind: "working" } | ReleaseConfirmOutcome;

/** The brand mark with a check inside the brackets. */
function ConfirmedMark() {
	return (
		<svg width={40} height={40} viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ color: "var(--text-primary)" }}>
			<path d="M11 6 H6.5 V26 H11" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
			<path d="M21 6 H25.5 V26 H21" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
			<path d="M12 16.5l2.8 2.8L20 13.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
		</svg>
	);
}

/** Reads the token from the fragment, confirms it once, and shows the answer. */
export function ReleaseConfirm() {
	const t = useTranslations("releases.confirm");
	const [view, setView] = useState<ConfirmView>({ kind: "working" });
	// React's development double-run of effects would confirm twice.
	const started = useRef(false);

	useEffect(() => {
		if (started.current) return;
		started.current = true;
		const token = tokenFromHash(window.location.hash);
		// Take the token out of the address bar, so it is not left in history or copied along with the page.
		if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
		const answer: Promise<ReleaseConfirmOutcome> = token
			? confirmReleaseEmails(token).catch((): ReleaseConfirmOutcome => ({ kind: "unavailable" }))
			: Promise.resolve({ kind: "invalid" });
		void answer.then(setView);
	}, []);

	if (view.kind === "working") {
		return (
			<div style={{ display: "flex", justifyContent: "center", padding: "48px 0" }}>
				<MarkLoader size="region" label={t("working")} />
			</div>
		);
	}

	// The catalogue carries one title and one text per outcome, keyed by the outcome's kind
	// (`lib/releases/subscribe.ts` `releaseConfirmCopy` holds the same English, for its tests).
	const confirmed = view.kind === "subscribed";

	return (
		<div
			role="status"
			style={{
				border: "1px solid var(--border-strong)",
				borderRadius: "var(--radius-xl)",
				background: "var(--surface)",
				boxShadow: "var(--shadow-md)",
				padding: 36,
				display: "flex",
				flexDirection: "column",
				gap: 16,
			}}
		>
			{confirmed ? <ConfirmedMark /> : null}
			<h1 style={{ ...disp, margin: 0, fontSize: 30, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.03em", color: "var(--text-primary)" }}>
				{t(`${view.kind}.title`)}
			</h1>
			<p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.55 }}>{t(`${view.kind}.text`)}</p>
			<div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
				<Button variant="default" nativeButton={false} render={<Link href="/releases" />}>
					{t("seeReleases")}
				</Button>
				<Button variant="outline" nativeButton={false} render={<Link href="/" />}>
					{t("home")}
				</Button>
			</div>
		</div>
	);
}
