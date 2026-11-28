"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The confirmation in front of revoking a gift code. A revoked code can never be redeemed again and
// cannot be un-revoked; a new gift is a new code. The reason goes to the platform audit trail.

import { zodResolver } from "@hookform/resolvers/zod";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@repo/ui/alert-dialog";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { revokeGiftAction } from "@/app/gifts/actions";

const revokeFormSchema = z.object({
	reason: z.string().trim().min(1, "A reason is required").max(2000),
});

type RevokeFormValues = z.infer<typeof revokeFormSchema>;

/**
 * A "Revoke" button that opens a confirmation asking for the reason. `onRevoked` runs after the
 * console revoked the gift; a refusal (already redeemed, expired) stays in the dialog as an error.
 */
export function RevokeGiftButton({
	giftId,
	summary,
	onRevoked,
}: {
	giftId: string;
	/** What the gift is, in words, for the dialog's title ("a 3-month Pro gift"). */
	summary: string;
	onRevoked: () => void;
}) {
	const [open, setOpen] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const form = useForm<RevokeFormValues>({
		resolver: zodResolver(revokeFormSchema),
		defaultValues: { reason: "" },
	});
	const pending = form.formState.isSubmitting;

	/** Revokes the gift; closes on success. */
	async function submit(values: RevokeFormValues) {
		setError(null);
		const res = await revokeGiftAction({ giftId, reason: values.reason });
		if (!res.ok) {
			setError(res.error ?? "Could not revoke the gift");
			return;
		}
		form.reset();
		setOpen(false);
		onRevoked();
	}

	return (
		<>
			<Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
				Revoke
			</Button>
			<AlertDialog
				open={open}
				onOpenChange={(next) => {
					if (!next && pending) return;
					if (!next) {
						form.reset();
						setError(null);
					}
					setOpen(next);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Revoke {summary}?</AlertDialogTitle>
						<AlertDialogDescription>
							The code stops working at once and cannot be restored. Anyone holding it is refused when
							they try to redeem it. To give the plan again, create a new gift.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<form className="grid gap-4" onSubmit={form.handleSubmit(submit)}>
						<div className="space-y-1">
							<Label htmlFor={`revoke-reason-${giftId}`}>Reason (recorded in the audit log)</Label>
							<Input
								id={`revoke-reason-${giftId}`}
								autoComplete="off"
								disabled={pending}
								{...form.register("reason")}
							/>
							{form.formState.errors.reason && (
								<p className="text-sm text-destructive">{form.formState.errors.reason.message}</p>
							)}
						</div>
						{error && <p className="text-sm text-destructive">{error}</p>}
						<AlertDialogFooter>
							<AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
							<Button type="submit" variant="destructive" pending={pending}>
								Revoke gift
							</Button>
						</AlertDialogFooter>
					</form>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
