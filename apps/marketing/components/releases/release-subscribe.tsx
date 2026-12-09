"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// "Get the next release by email" (approved design: the sidebar form in
// out/release-canvas/project/ReleasePost.dc.html). Double opt-in: sending the form only emails a
// confirmation link; the address joins the list when that link is opened (lib/releases/subscribe.ts).

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@repo/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@repo/ui/form";
import { Input } from "@repo/ui/input";
import { disp } from "@repo/brand/site-primitives";
import { requestReleaseEmails } from "@/app/server/actions/releases";
import { TranslatedFormMessage, useFormErrorText } from "@/components/i18n/form-message";
import { releaseSubscribeSchema, type ReleaseSubscribeInput } from "@/lib/releases/subscribe";

/** The box: a hairline in ink, as in the design, so it reads as the one thing to act on in a sidebar. */
const BOX: React.CSSProperties = {
	border: "1px solid var(--text-primary)",
	background: "var(--surface)",
	padding: 20,
	display: "flex",
	flexDirection: "column",
	gap: 10,
};

/** The title and the promise above the field. */
function Heading() {
	const t = useTranslations("releases.subscribe");
	return (
		<>
			<p style={{ ...disp, margin: 0, fontSize: 17, fontWeight: 600, color: "var(--text-primary)" }}>{t("title")}</p>
			<p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: "var(--text-secondary)" }}>
				{t("promise")}
			</p>
		</>
	);
}

/** Props for {@link ReleaseSubscribe}. */
export interface ReleaseSubscribeProps {
	/** Extra style for the outer box, for the page that places it. */
	style?: React.CSSProperties;
}

/** The release-email sign-up box, then a "check your inbox" note in its place once it is sent. */
export function ReleaseSubscribe({ style }: ReleaseSubscribeProps) {
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const t = useTranslations("releases.subscribe");
	const errorText = useFormErrorText();

	const form = useForm<ReleaseSubscribeInput>({
		resolver: zodResolver(releaseSubscribeSchema),
		mode: "onSubmit",
		defaultValues: { email: "", website: "" },
	});

	if (sentTo) {
		return (
			<div role="status" style={{ ...BOX, ...style }}>
				<p style={{ ...disp, margin: 0, fontSize: 17, fontWeight: 600, color: "var(--text-primary)" }}>{t("checkTitle")}</p>
				<p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: "var(--text-secondary)" }}>
					{t.rich("checkText", {
						email: sentTo,
						b: (chunks) => <b style={{ color: "var(--text-primary)", overflowWrap: "anywhere" }}>{chunks}</b>,
					})}
				</p>
				<button
					type="button"
					onClick={() => {
						setSentTo(null);
						form.reset({ email: "", website: "" });
					}}
					style={{ alignSelf: "flex-start", padding: 0, border: 0, background: "none", font: "inherit", fontSize: 13, color: "var(--text-secondary)", textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}
				>
					{t("differentAddress")}
				</button>
			</div>
		);
	}

	return (
		<Form {...form}>
			<form
				noValidate
				aria-label={t("title")}
				style={{ ...BOX, ...style }}
				onSubmit={form.handleSubmit(async (values) => {
					setError(null);
					const result = await requestReleaseEmails(values).catch(() => null);
					if (result?.ok) {
						setSentTo(values.email.trim().toLowerCase());
						return;
					}
					setError(result ? result.error : t("network"));
				})}
			>
				<Heading />
				<FormField
					control={form.control}
					name="email"
					render={({ field }) => (
						<FormItem>
							<FormLabel style={{ fontSize: 12, color: "var(--text-secondary)" }}>{t("email")}</FormLabel>
							<FormControl>
								<Input type="email" autoComplete="email" placeholder="you@company.com" {...field} />
							</FormControl>
							<TranslatedFormMessage />
						</FormItem>
					)}
				/>
				{/* Honeypot: hidden from people and from assistive tech; a bot that fills it is told "sent". */}
				<div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
					<label htmlFor="release-subscribe-website">{t("website")}</label>
					<input id="release-subscribe-website" type="text" tabIndex={-1} autoComplete="off" {...form.register("website")} />
				</div>
				{error ? (
					<p role="alert" style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--text-primary)" }}>
						{errorText(error)}
					</p>
				) : null}
				<Button type="submit" pending={form.formState.isSubmitting}>
					{form.formState.isSubmitting ? t("sending") : t("submit")}
				</Button>
				<p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: "var(--text-tertiary)" }}>
					{t("privacyLine")}{" "}
					<Link href="/privacy" style={{ color: "var(--text-secondary)", textDecoration: "underline", textUnderlineOffset: 2 }}>
						{t("privacy")}
					</Link>
				</p>
			</form>
		</Form>
	);
}
