"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The marketing app's catastrophic boundary: it renders only when the ROOT layout itself fails, so it
// supplies its own <html>/<body>, re-declares the brand fonts and imports the stylesheet, and relies
// on no provider (no theme class: the light token set applies). Same copy as `error.tsx`, in the
// visitor's language: with no intl provider above it, the language is read in the browser from the
// NEXT_LOCALE cookie, else the browser's languages, the way i18n/request.ts reads them on the server.

import { useEffect, useSyncExternalStore } from "react";
import { createTranslator } from "next-intl";
import { type Locale, LOCALE_COOKIE, resolveLocale } from "@/i18n/locales";
import { MESSAGES } from "@/i18n/messages";
import Link from "next/link";
import { brandFontVariables } from "@repo/brand/fonts";
import { AlethiaMark } from "@repo/brand/lockup";
import { Button } from "@repo/ui/button";
import { ErrorState } from "@repo/ui/error-state";
import "./globals.css";

/** The visitor's language as the browser knows it: the stored choice, else its preferred languages. */
function browserLocale(): Locale {
	const cookie = document.cookie
		.split("; ")
		.find((part) => part.startsWith(`${LOCALE_COOKIE}=`))
		?.slice(LOCALE_COOKIE.length + 1);
	return resolveLocale(cookie, navigator.languages.join(","));
}

/** The server cannot see the browser's choice; it renders English, as i18n/request.ts would with none. */
function serverLocale(): Locale {
	return "en";
}

/** The language never changes while this page is up, so there is nothing to subscribe to. */
function noSubscription(): () => void {
	return () => undefined;
}

/** The marketing app's root-layout failure page: its own document, retry, contact, and the digest. */
export default function GlobalError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	// English on the server and for hydration, then the visitor's language in the browser.
	const locale = useSyncExternalStore(noSubscription, browserLocale, serverLocale);
	const t = createTranslator({ locale, messages: MESSAGES[locale], namespace: "errors.error" });

	useEffect(() => {
		console.error("[marketing] root error:", error.digest ?? error.message, error);
	}, [error]);

	return (
		<html lang={locale}>
			<body className={`${brandFontVariables} antialiased`}>
				<ErrorState
					fullPage
					// The hollow dot is the brand's "failed" shape: the mark's point, drawn as a ring.
					mark={<AlethiaMark className="[&_circle]:fill-none [&_circle]:stroke-current [&_circle]:[stroke-width:1.6]" />}
					title={t("title")}
					description={t("description")}
					actions={
						<>
							<Button size="sm" onClick={reset}>
								{t("retry")}
							</Button>
							<Button size="sm" variant="outline" nativeButton={false} render={<Link href="/contact" />}>
								{t("contact")}
							</Button>
							{error.digest ? (
								<span className="basis-full select-all font-mono text-ui-xs text-text-tertiary">
									{t("ref", { digest: error.digest })}
								</span>
							) : null}
						</>
					}
				/>
			</body>
		</html>
	);
}
