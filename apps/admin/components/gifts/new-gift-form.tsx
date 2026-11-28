"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { zodResolver } from "@hookform/resolvers/zod";
import { formatDate } from "@repo/format";
import { Button } from "@repo/ui/button";
import { CopyButton } from "@repo/ui/copy-button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import { TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { type CreateGiftResult, createGiftAction } from "@/app/gifts/actions";
import {
	GIFT_PLAN_LABEL,
	GIFT_TERM_LABEL,
	GIFT_TERMS,
	type GiftFormValues,
	giftFormDefaults,
	giftFormSchema,
	MAX_EXPIRY_DAYS_AHEAD,
	MAX_GIFT_SEATS,
	utcDayAfter,
} from "@/lib/platform/gifts";

/** The created gift, as the reveal shows it. */
type Created = Required<Pick<CreateGiftResult, "gift" | "code">> &
	Pick<CreateGiftResult, "redeemUrl" | "recipientEmail" | "recipientRecorded">;

/**
 * "New gift": a Pro gift code for a term of 1, 3 or 12 months, with optional seats, a note for the
 * recipient, an optional recipient address and the day the unredeemed code expires (30 days out by
 * default). On success the form gives way to the code, which is shown this once.
 *
 * `today` is the server's UTC day, so the date bounds do not depend on the operator's clock.
 */
export function NewGiftForm({ today }: { today: string }) {
	const router = useRouter();
	const now = new Date(`${today}T12:00:00.000Z`);
	const form = useForm<GiftFormValues>({
		resolver: zodResolver(giftFormSchema),
		defaultValues: giftFormDefaults(now),
	});
	const [error, setError] = useState<string | null>(null);
	const [created, setCreated] = useState<Created | null>(null);
	const { errors, isSubmitting } = form.formState;

	/** Creates the gift and switches to the one-time reveal. */
	async function submit(values: GiftFormValues) {
		setError(null);
		const res = await createGiftAction(values);
		if (!res.ok || !res.gift || !res.code) {
			setError(res.error ?? "Could not create the gift");
			return;
		}
		setCreated({
			gift: res.gift,
			code: res.code,
			redeemUrl: res.redeemUrl,
			recipientEmail: res.recipientEmail,
			recipientRecorded: res.recipientRecorded,
		});
		form.reset(giftFormDefaults(now));
		router.refresh();
	}

	if (created) {
		return <GiftCodeReveal created={created} onDone={() => setCreated(null)} />;
	}

	return (
		<form className="grid gap-4 rounded-lg border p-4" onSubmit={form.handleSubmit(submit)}>
			<div className="grid gap-4 sm:grid-cols-4">
				<div className="space-y-1">
					<Label htmlFor="gift-plan">Plan</Label>
					<Input id="gift-plan" value={GIFT_PLAN_LABEL} readOnly disabled />
				</div>
				<div className="space-y-1">
					<Label htmlFor="gift-term">Term</Label>
					<Controller
						control={form.control}
						name="termMonths"
						render={({ field }) => (
							<Select value={field.value} onValueChange={field.onChange}>
								<SelectTrigger id="gift-term" className="w-full">
									<SelectValue placeholder="Term" />
								</SelectTrigger>
								<SelectContent>
									{GIFT_TERMS.map((t) => (
										<SelectItem key={t} value={t}>
											{GIFT_TERM_LABEL[t]}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
					/>
				</div>
				<div className="space-y-1">
					<Label htmlFor="gift-seats">Seats (optional)</Label>
					<Input
						id="gift-seats"
						inputMode="numeric"
						autoComplete="off"
						placeholder={`1–${MAX_GIFT_SEATS}`}
						{...form.register("seats")}
					/>
					{errors.seats && <p className="text-sm text-destructive">{errors.seats.message}</p>}
				</div>
				<div className="space-y-1">
					<Label htmlFor="gift-expires">Code expires (end of day, UTC)</Label>
					<Input
						id="gift-expires"
						type="date"
						min={today}
						max={utcDayAfter(now, MAX_EXPIRY_DAYS_AHEAD)}
						{...form.register("expiresOn")}
					/>
					{errors.expiresOn && <p className="text-sm text-destructive">{errors.expiresOn.message}</p>}
				</div>
			</div>
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-1">
					<Label htmlFor="gift-recipient">Recipient email (optional)</Label>
					<Input id="gift-recipient" type="email" autoComplete="off" {...form.register("recipientEmail")} />
					{errors.recipientEmail && (
						<p className="text-sm text-destructive">{errors.recipientEmail.message}</p>
					)}
				</div>
				<div className="space-y-1">
					<Label htmlFor="gift-reason">Reason (recorded in the audit log)</Label>
					<Input id="gift-reason" autoComplete="off" {...form.register("reason")} />
					{errors.reason && <p className="text-sm text-destructive">{errors.reason.message}</p>}
				</div>
			</div>
			<div className="space-y-1">
				<Label htmlFor="gift-note">Note for the recipient (optional)</Label>
				<Textarea id="gift-note" rows={2} {...form.register("note")} />
				<p className="text-xs text-muted-foreground">Shown to whoever redeems the code.</p>
				{errors.note && <p className="text-sm text-destructive">{errors.note.message}</p>}
			</div>
			{error && <p className="text-sm text-destructive">{error}</p>}
			<div>
				<Button type="submit" pending={isSubmitting}>
					Create gift
				</Button>
			</div>
		</form>
	);
}

/**
 * The one-time reveal of a new gift's code, with a copy button. The console stores only the code's
 * hash, so once this is dismissed or the page is left, the code cannot be shown again.
 */
function GiftCodeReveal({ created, onDone }: { created: Created; onDone: () => void }) {
	const { gift, code, redeemUrl, recipientEmail, recipientRecorded } = created;
	return (
		<div className="grid gap-4 rounded-lg border p-4" role="region" aria-label="New gift code">
			<div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-sm">
				<TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
				<p>
					<span className="font-medium">This code is shown once.</span> Copy it now. It is not stored
					anywhere it can be read back; if it is lost, revoke this gift and create a new one.
				</p>
			</div>
			<div className="space-y-1">
				<Label>Gift code</Label>
				<div className="flex items-center gap-3">
					<code className="select-all font-mono text-base tracking-wide">{code}</code>
					<CopyButton text={code} />
				</div>
			</div>
			{redeemUrl && (
				<div className="space-y-1">
					<Label>Redeem link</Label>
					<div className="flex items-center gap-3">
						<code className="select-all break-all font-mono text-xs">{redeemUrl}</code>
						<CopyButton text={redeemUrl} />
					</div>
				</div>
			)}
			<p className="text-sm text-muted-foreground">
				{GIFT_PLAN_LABEL} for {GIFT_TERM_LABEL[termKey(gift.termMonths)]}
				{gift.seats ? ` · ${gift.seats} seats` : ""} · redeemable until{" "}
				{formatDate(gift.expiresAt, "datetime", "UTC")} UTC
			</p>
			{recipientEmail &&
				(recipientRecorded ? (
					<p className="text-sm">The console recorded {recipientEmail} as the recipient.</p>
				) : (
					<p className="text-sm">
						The console did not record a recipient, so nothing was sent to {recipientEmail}. Send them
						the code yourself.
					</p>
				))}
			<div>
				<Button type="button" variant="outline" onClick={onDone}>
					I have copied the code
				</Button>
			</div>
		</div>
	);
}

/** The form's key for a term in months. */
function termKey(months: 1 | 3 | 12): (typeof GIFT_TERMS)[number] {
	return months === 12 ? "12" : months === 3 ? "3" : "1";
}
