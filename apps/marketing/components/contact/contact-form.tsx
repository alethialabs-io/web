"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { type ComponentProps, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@repo/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@repo/ui/form";
import { Input } from "@repo/ui/input";
import { Textarea } from "@repo/ui/textarea";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@repo/ui/select";
import { CountrySelect } from "@repo/ui/country-select";
import { isPhoneCountry, PhoneInput } from "@repo/ui/phone-input";
import { COUNTRY_OPTIONS } from "@repo/ui/countries";
import type { Locale } from "@/i18n/locales";
import { submitContactLead } from "@/app/server/actions/contact";
import { TranslatedFormMessage, useFormErrorText } from "@/components/i18n/form-message";
import { disp, Icon, mono } from "@repo/brand/site-primitives";
import {
	CONTACT_TOPICS,
	contactLeadSchema,
	DEFAULT_CONTACT_TOPIC,
	DEFAULT_COUNTRY,
	INTERESTS,
	normalizeWebsite,
	SALES_MAIL,
	SIZES,
	topicAsksInterest,
	topicAsksSize,
	type ContactLeadInput,
	type ContactTopic,
} from "@/lib/validations/contact.schema";

/**
 * Each product-interest option's key in the `contact.form.interests` catalogue. The option's VALUE
 * stays the English enum the schema and the sales email use; only the words on screen change.
 */
const INTEREST_KEYS: Record<(typeof INTERESTS)[number], "governance" | "console" | "cli" | "runners" | "ai" | "selfManaged" | "other"> = {
	"Enterprise governance": "governance",
	"Console — control plane": "console",
	"alethia CLI": "cli",
	"Runners & jobs": "runners",
	"AI agent & MCP": "ai",
	"Self-managed deployment": "selfManaged",
	"Something else": "other",
};

/** The words of a field label plus its "optional" tag, shared by {@link FieldLabel} and the topic legend. */
function LabelText({
	children,
	optional,
}: {
	children: React.ReactNode;
	optional?: boolean;
}) {
	const t = useTranslations("contact.form");
	return (
		<span style={{ display: "flex", alignItems: "center" }}>
			<span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-secondary)" }}>
				{children}
			</span>
			{optional && (
				<span
					style={{
						...mono,
						fontSize: 10,
						letterSpacing: "0.04em",
						textTransform: "uppercase",
						color: "var(--text-disabled)",
						marginLeft: 8,
					}}
				>
					{t("optional")}
				</span>
			)}
		</span>
	);
}

/**
 * A field's label as a real `<label for>` pointing at its control. It used to be a `<span>`, so
 * every field's accessible name came from its placeholder (or, for the country and select fields,
 * from nothing), and clicking a label did not focus its field.
 */
function FieldLabel({ children, optional }: { children: React.ReactNode; optional?: boolean }) {
	return (
		<FormLabel className="block font-normal">
			<LabelText optional={optional}>{children}</LabelText>
		</FormLabel>
	);
}

/** The fields the server can name in an error, in on-screen order. */
const FIELD_ORDER = [
	"topic",
	"email",
	"name",
	"company",
	"country",
	"phone",
	"website",
	"companySize",
	"interest",
	"message",
	"consent",
] as const;

/** Props for {@link ContactForm}. Every field is optional; the bare form opens on a product demo. */
export interface ContactFormProps {
	/** The topic the form opens on. */
	topic?: ContactTopic;
	/** Overrides the topic's own submit label. */
	submitLabel?: string;
	/**
	 * Show the topic picker. The contact page does; a form embedded in a page that is
	 * already about one topic does not, and posts its preset.
	 */
	showTopic?: boolean;
	/** The ISO alpha-2 country the country and phone fields open on. Defaults to {@link DEFAULT_COUNTRY}. */
	defaultCountry?: string;
}

/** The country names the phone field's flag menu shows. */
type PhoneLabels = NonNullable<ComponentProps<typeof PhoneInput>["labels"]>;

/**
 * The phone field's country names in `locale`, from the browser's own region names
 * (`Intl.DisplayNames`), or undefined for English, which the field already speaks.
 */
function phoneCountryLabels(locale: Locale): PhoneLabels | undefined {
	if (locale === "en") return undefined;
	const names = new Intl.DisplayNames([locale], { type: "region" });
	const labels: PhoneLabels = {};
	for (const { code } of COUNTRY_OPTIONS) {
		if (isPhoneCountry(code)) labels[code] = names.of(code) ?? code;
	}
	return labels;
}

/**
 * The one contact form on the site. Wires react-hook-form + the shared zod
 * schema into our UI kit, posts to the public `submitContactLead` server action,
 * and swaps to a success card on success. The topic decides which of the
 * company-size and product-interest fields are asked, and what the button says.
 */
export function ContactForm({ topic, submitLabel, showTopic = false, defaultCountry }: ContactFormProps) {
	const locale = useLocale();
	const phoneLabels = useMemo(() => phoneCountryLabels(locale), [locale]);
	// The visitor's country when the phone field supports it, else the schema default.
	const openingCountry = defaultCountry && isPhoneCountry(defaultCountry) ? defaultCountry : DEFAULT_COUNTRY;
	const [sent, setSent] = useState(false);
	const [formError, setFormError] = useState<string | null>(null);
	const [pending, startTransition] = useTransition();
	const formRef = useRef<HTMLFormElement>(null);
	const thanksRef = useRef<HTMLHeadingElement>(null);
	const initialTopic = topic ?? DEFAULT_CONTACT_TOPIC;
	const t = useTranslations("contact.form");
	const errorText = useFormErrorText();

	const form = useForm<ContactLeadInput>({
		resolver: zodResolver(contactLeadSchema),
		// Judge a field when the visitor leaves it, then live while they fix it — not from the first
		// keystroke, which flagged "Enter a valid company email." before anyone had finished typing.
		mode: "onTouched",
		reValidateMode: "onChange",
		defaultValues: {
			topic: initialTopic,
			email: "",
			name: "",
			country: openingCountry,
			phone: "",
			company: "",
			website: "",
			companySize: undefined,
			interest: undefined,
			message: "",
			consent: false,
			honeypot: "",
		},
	});

	const currentTopic = useWatch({ control: form.control, name: "topic" });
	const asksSize = topicAsksSize(currentTopic);
	const asksInterest = topicAsksInterest(currentTopic);
	const showDetailRow = asksSize || asksInterest;

	/**
	 * Submit via the server action; show success card or toast the error. A field
	 * the chosen topic does not ask is dropped first, so switching from "Product
	 * demo" to "Something else" does not mail a hidden company size along with it.
	 */
	function onSubmit(values: ContactLeadInput) {
		const lead: ContactLeadInput = {
			...values,
			website: values.website ? normalizeWebsite(values.website) : undefined,
			companySize: topicAsksSize(values.topic) ? values.companySize : undefined,
			interest: topicAsksInterest(values.topic) ? values.interest : undefined,
		};
		setFormError(null);
		startTransition(async () => {
			try {
				const result = await submitContactLead(lead);
				if (result.ok) {
					setSent(true);
					return;
				}
				for (const name of FIELD_ORDER) {
					const message = result.fieldErrors?.[name];
					if (message) form.setError(name, { message });
				}
				setFormError(result.error);
				focusFirstInvalid();
			} catch {
				// A network drop or a deploy mid-submit: nothing the server said, so say what to do.
				toast.error(t("network", { email: SALES_MAIL }));
			}
		});
	}

	/**
	 * Moves focus to the first field showing an error, after React has painted the error state.
	 * react-hook-form can only focus fields it holds a ref for, and the country, phone, select and
	 * consent controls are not plain inputs — so a failed submit used to leave focus on the button.
	 */
	function focusFirstInvalid() {
		requestAnimationFrame(() => {
			const target = formRef.current?.querySelector<HTMLElement>(
				'[aria-invalid="true"], [data-error="true"]',
			);
			target?.focus();
		});
	}

	// The thank-you card replaces the form, so move focus to it and let a screen reader announce it.
	useEffect(() => {
		if (sent) thanksRef.current?.focus();
	}, [sent]);

	const firstName = form.getValues("name").trim().split(" ")[0];

	if (sent) {
		return (
			<div
				role="status"
				aria-live="polite"
				style={{
					border: "1px solid var(--border)",
					borderRadius: "var(--radius-xl)",
					background: "var(--surface)",
					boxShadow: "var(--shadow-md)",
					padding: "48px 40px",
					textAlign: "center",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
				}}
			>
				<span
					style={{
						display: "grid",
						placeItems: "center",
						width: 52,
						height: 52,
						borderRadius: "var(--radius-full)",
						border: "1px solid var(--border-strong)",
						background: "var(--surface-muted)",
						color: "var(--text-primary)",
						marginBottom: 22,
					}}
				>
					<Icon k="check" size={24} sw={2.2} />
				</span>
				<h3
					ref={thanksRef}
					tabIndex={-1}
					style={{
						outline: "none",
						...disp,
						fontSize: 24,
						fontWeight: 600,
						letterSpacing: "-0.03em",
						margin: "0 0 10px",
						color: "var(--text-primary)",
					}}
				>
					{firstName ? t("thanksNamed", { name: firstName }) : t("thanks")}
				</h3>
				<p
					style={{
						fontSize: 14.5,
						color: "var(--text-tertiary)",
						margin: "0 0 26px",
						maxWidth: 340,
						lineHeight: 1.6,
					}}
				>
					{t("thanksText")}
				</p>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 9,
						...mono,
						fontSize: 11.5,
						color: "var(--text-disabled)",
					}}
				>
					<Icon k="lock" size={13} sw={1.7} />
					{t("preferEmail")}{" "}
					<a href={`mailto:${SALES_MAIL}`} style={{ color: "var(--text-secondary)" }}>
						{SALES_MAIL}
					</a>
				</div>
			</div>
		);
	}

	return (
		<Form {...form}>
			<form
				ref={formRef}
				noValidate
				onSubmit={form.handleSubmit(onSubmit, focusFirstInvalid)}
				style={{
					border: "1px solid var(--border)",
					borderRadius: "var(--radius-xl)",
					background: "var(--surface)",
					boxShadow: "var(--shadow-md)",
					overflow: "hidden",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 10,
						padding: "16px 24px",
						borderBottom: "1px solid var(--border)",
						background: "var(--surface-muted)",
					}}
				>
					<Icon k="building" size={15} />
					<span style={{ ...disp, fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
						{t("header")}
					</span>
					<span style={{ ...mono, fontSize: 10, color: "var(--text-tertiary)", marginLeft: "auto" }}>
						{t("duration")}
					</span>
				</div>

				<div style={{ padding: "24px 24px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
					{/* Honeypot — hidden from humans; bots that fill it are dropped server-side. */}
					<input
						{...form.register("honeypot")}
						type="text"
						tabIndex={-1}
						autoComplete="off"
						aria-hidden="true"
						style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
					/>

					{showTopic ? (
						<FormField
							control={form.control}
							name="topic"
							render={({ field }) => (
								<FormItem>
									{/* Native radios in a fieldset: a submitted form input, so a
									    radiogroup and not SegmentedControl's toggle buttons — and
									    four options, which is past what that control is for. */}
									<fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
										<legend style={{ padding: 0, marginBottom: 8 }}>
											<LabelText>{t("topicLegend")}</LabelText>
										</legend>
										<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
											{CONTACT_TOPICS.map((option) => {
												const checked = field.value === option;
												return (
													<label
														key={option}
														className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-md)] border px-3 py-2.5 transition-colors"
														style={{
															borderColor: checked ? "var(--border-strong)" : "var(--border)",
															background: checked ? "var(--surface-muted)" : "transparent",
															fontSize: 13,
															color: checked ? "var(--text-primary)" : "var(--text-secondary)",
														}}
													>
														<input
															type="radio"
															name={field.name}
															value={option}
															checked={checked}
															onChange={() => field.onChange(option)}
															onBlur={field.onBlur}
															style={{ accentColor: "var(--text-primary)", margin: 0, flexShrink: 0 }}
														/>
														{t(`topics.${option}`)}
													</label>
												);
											})}
										</div>
									</fieldset>
									<p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--text-tertiary)" }}>
										{t.rich("enterpriseHint", {
											sales: (chunks) => (
												<Link
													href="/contact/sales"
													style={{ color: "var(--text-secondary)", textDecoration: "underline", textUnderlineOffset: 2 }}
												>
													{chunks}
												</Link>
											),
										})}
									</p>
									<TranslatedFormMessage className="text-destructive text-[11px]" />
								</FormItem>
							)}
						/>
					) : null}

					<FormField
						control={form.control}
						name="email"
						render={({ field }) => (
							<FormItem>
								<FieldLabel>{t("email")}</FieldLabel>
								<FormControl>
									<Input
										type="email"
										placeholder="you@company.com"
										autoComplete="email"
										{...field}
									/>
								</FormControl>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					<FormField
						control={form.control}
						name="name"
						render={({ field }) => (
							<FormItem>
								<FieldLabel>{t("name")}</FieldLabel>
								<FormControl>
									<Input
										type="text"
										placeholder={t("namePlaceholder")}
										autoComplete="name"
										{...field}
									/>
								</FormControl>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					<FormField
						control={form.control}
						name="company"
						render={({ field }) => (
							<FormItem>
								<FieldLabel optional>{t("company")}</FieldLabel>
								<FormControl>
									<Input
										type="text"
										placeholder="Acme"
										autoComplete="organization"
										{...field}
									/>
								</FormControl>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					<FormField
						control={form.control}
						name="country"
						render={({ field, fieldState }) => (
							<FormItem>
								<FieldLabel>{t("country")}</FieldLabel>
								<FormControl>
									<CountrySelect
										value={field.value}
										onChange={field.onChange}
										invalid={!!fieldState.error}
									/>
								</FormControl>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					<FormField
						control={form.control}
						name="phone"
						render={({ field }) => (
							<FormItem>
								<FieldLabel optional>{t("phone")}</FieldLabel>
								<FormControl>
									<PhoneInput
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
										defaultCountry={openingCountry}
										labels={phoneLabels}
										autoComplete="tel"
										placeholder={t("phonePlaceholder")}
									/>
								</FormControl>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					<FormField
						control={form.control}
						name="website"
						render={({ field }) => (
							<FormItem>
								<FieldLabel optional>{t("website")}</FieldLabel>
								<FormControl>
									<Input
										type="text"
										inputMode="url"
										autoComplete="url"
										autoCapitalize="none"
										spellCheck={false}
										placeholder="acme.com"
										style={mono}
										{...field}
									/>
								</FormControl>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					{/* The size/interest row folds instead of popping in and out, so switching topic does
					    not make the sticky form jump under the cursor. "Something else" keeps the row
					    mounted but inert and folded; the schema only requires what the topic asks. */}
					<div
						inert={!showDetailRow}
						aria-hidden={!showDetailRow}
						style={{
							display: "grid",
							gridTemplateRows: showDetailRow ? "1fr" : "0fr",
							marginTop: showDetailRow ? 0 : -16,
							transition: "grid-template-rows 220ms ease, margin-top 220ms ease",
						}}
					>
						<div
							style={{ minHeight: 0, overflow: showDetailRow ? "visible" : "hidden" }}
							className={asksInterest ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : "grid grid-cols-1 gap-4"}
						>
							{asksSize || !asksInterest ? (
								<FormField
									control={form.control}
									name="companySize"
									render={({ field }) => (
										<FormItem>
											<FieldLabel>{t("size")}</FieldLabel>
											<Select value={field.value} onValueChange={field.onChange}>
												<FormControl>
													<SelectTrigger className="w-full">
														<SelectValue placeholder={t("sizePlaceholder")} />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													{SIZES.map((s) => (
														<SelectItem key={s} value={s}>
															{s}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<TranslatedFormMessage className="text-destructive text-[11px]" />
										</FormItem>
									)}
								/>
							) : null}
							{asksInterest ? (
								<FormField
									control={form.control}
									name="interest"
									render={({ field }) => (
										<FormItem>
											<FieldLabel>{t("interest")}</FieldLabel>
											<Select value={field.value} onValueChange={field.onChange}>
												<FormControl>
													<SelectTrigger className="w-full">
														<SelectValue placeholder={t("interestPlaceholder")} />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													{INTERESTS.map((s) => (
														<SelectItem key={s} value={s}>
															{t(`interests.${INTEREST_KEYS[s]}`)}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<TranslatedFormMessage className="text-destructive text-[11px]" />
										</FormItem>
									)}
								/>
							) : null}
						</div>
					</div>

					<FormField
						control={form.control}
						name="message"
						render={({ field }) => (
							<FormItem>
								<FieldLabel optional>{t("message")}</FieldLabel>
								<FormControl>
									<Textarea
										rows={6}
										className="min-h-36"
										placeholder={t(`messagePlaceholder.${currentTopic}`)}
										style={{ resize: "vertical" }}
										{...field}
									/>
								</FormControl>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					<FormField
						control={form.control}
						name="consent"
						render={({ field }) => (
							<FormItem>
								<label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer", padding: "4px 0" }}>
									<FormControl>
										<input
											type="checkbox"
											checked={field.value}
											onChange={(e) => field.onChange(e.target.checked)}
											onBlur={field.onBlur}
											style={{ marginTop: 1, accentColor: "var(--text-primary)", width: 18, height: 18, flexShrink: 0 }}
										/>
									</FormControl>
									{/*
									  * RESPONSE-ONLY (#2371). This used to read "I agree to receive
									  * communications … I can withdraw consent at any time via the
									  * unsubscribe link in any email" — and there is no marketing
									  * list, no unsubscribe link and no email to withdraw from. A
									  * false promise inside a consent control is worse than no
									  * control: it is the one sentence a person is asked to rely on.
									  *
									  * What is collected is used to reply to this enquiry and for
									  * nothing else, so the box acknowledges that rather than
									  * consenting to marketing that does not exist.
									  */}
									<span style={{ fontSize: 11.5, color: "var(--text-tertiary)", lineHeight: 1.55 }}>
										{t.rich("consent", {
											privacy: (chunks) => (
												<Link
													href="/privacy"
													style={{ color: "var(--text-secondary)", textDecoration: "underline", textUnderlineOffset: 2 }}
												>
													{chunks}
												</Link>
											),
										})}
									</span>
								</label>
								<TranslatedFormMessage className="text-destructive text-[11px]" />
							</FormItem>
						)}
					/>

					{formError ? (
						<p
							role="alert"
							style={{
								margin: 0,
								padding: "10px 12px",
								border: "1px solid var(--border-strong)",
								borderRadius: "var(--radius-md)",
								background: "var(--surface-muted)",
								fontSize: 13,
								lineHeight: 1.5,
								color: "var(--text-primary)",
							}}
						>
							{errorText(formError)}
						</p>
					) : null}

					<Button
						type="submit"
						size="lg"
						disabled={pending}
						style={{ width: "100%", marginTop: 4 }}
					>
						{pending ? t("sending") : (submitLabel ?? t(`submit.${currentTopic}`))}
						{!pending && <Icon k="arrow" size={15} />}
					</Button>
				</div>
			</form>
		</Form>
	);
}
