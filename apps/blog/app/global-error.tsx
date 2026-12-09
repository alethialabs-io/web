"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The blog app's catastrophic boundary: it renders only when the ROOT layout itself fails, so it
// supplies its own <html>/<body>, re-declares the brand fonts and imports the stylesheet, and relies
// on no provider (no theme class: the light token set applies). Same copy as `error.tsx`.
// `/contact` is the marketing zone's page on the same origin, so it is a plain `<a>`: `next/link`
// would prefix this app's basePath (`/news`) and point at a page that does not exist.

import { useEffect, useSyncExternalStore } from "react";
import { brandFontVariables } from "@repo/brand/fonts";
import { AlethiaMark } from "@repo/brand/lockup";
import { Button } from "@repo/ui/button";
import { ErrorState } from "@repo/ui/error-state";
import { LOCALE_COOKIE, type Locale, resolveLocale } from "@/i18n/locales";
import bgErrors from "@/i18n/messages/bg/errors.json";
import enErrors from "@/i18n/messages/en/errors.json";
import "./global.css";

/** This page replaces the root layout, so the message provider is gone: it carries its own words. */
const TEXT: Readonly<Record<Locale, typeof enErrors.error>> = { en: enErrors.error, bg: bgErrors.error };

/** The reader's language as the server would resolve it: the `NEXT_LOCALE` cookie, else the browser's. */
function browserLocale(): Locale {
	const cookie = document.cookie
		.split(";")
		.map((part) => part.trim().split("="))
		.find(([name]) => name === LOCALE_COOKIE)?.[1];
	return resolveLocale(cookie, navigator.languages.join(","));
}

/** The language never changes while this page is up, so there is nothing to subscribe to. */
function noSubscription(): () => void {
	return () => {};
}

/** The server render's language: it has no cookie or browser to read. */
function englishOnServer(): Locale {
	return "en";
}

/** The blog app's root-layout failure page: its own document, retry, contact, and the digest. */
export default function GlobalError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	// English on the server, the reader's language in the browser; nothing to subscribe to.
	const locale = useSyncExternalStore(noSubscription, browserLocale, englishOnServer);
	const text = TEXT[locale];
	useEffect(() => {
		console.error("[blog] root error:", error.digest ?? error.message, error);
	}, [error]);

	return (
		<html lang={locale}>
			<body className={`${brandFontVariables} antialiased`}>
				<ErrorState
					fullPage
					// The hollow dot is the brand's "failed" shape: the mark's point, drawn as a ring.
					mark={<AlethiaMark className="[&_circle]:fill-none [&_circle]:stroke-current [&_circle]:[stroke-width:1.6]" />}
					title={text.title}
					description={text.description}
					actions={
						<>
							<Button size="sm" onClick={reset}>
								{text.retry}
							</Button>
							{/* eslint-disable-next-line @next/next/no-html-link-for-pages -- another zone: `next/link` would prefix /news */}
							<Button size="sm" variant="outline" nativeButton={false} render={<a href="/contact" />}>
								{text.contact}
							</Button>
							{error.digest ? (
								<span className="basis-full select-all font-mono text-ui-xs text-text-tertiary">
									{text.ref.replace("{digest}", error.digest)}
								</span>
							) : null}
						</>
					}
				/>
			</body>
		</html>
	);
}
