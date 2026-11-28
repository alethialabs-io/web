// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { PageToolbar } from "@repo/ui/page-toolbar";
import { SectionHeading } from "@repo/ui/section-heading";
import type { Metadata } from "next";
import { GiftList } from "@/components/gifts/gift-list";
import { NewGiftForm } from "@/components/gifts/new-gift-form";
import { NotAuthorized } from "@/components/not-authorized";
import { StaffShell } from "@/components/staff-shell";
import { getStaff, isPlatformAdmin } from "@/lib/auth/staff";
import { listGifts } from "@/lib/platform/console-client";
import { type GiftPage, giftListQuery, giftPageSchema, parseStatusParam } from "@/lib/platform/gifts";

export const metadata: Metadata = {
	title: "Gifts · Alethia staff",
	description: "Pro gift codes: create one, see what became of each, revoke an unredeemed one.",
};

export const dynamic = "force-dynamic";

/**
 * The staff gift page (`/gifts`): Pro gift codes the console mints. Reads gate on `getStaff()`;
 * creating and revoking gate on `assertPlatformAdmin()` and are audited (app/gifts/actions.ts).
 * A new code is shown once, by the form that created it; the list never carries codes.
 */
export default async function GiftsPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string }>;
}) {
	const staff = await getStaff();
	if (!staff) return <NotAuthorized />;

	const status = parseStatusParam((await searchParams).status);
	let first: GiftPage | null = null;
	let loadError: string | null = null;
	try {
		first = giftPageSchema.parse(await listGifts(giftListQuery({ status })));
	} catch (err) {
		loadError = err instanceof Error ? err.message : "the console did not answer";
	}
	const canAct = isPlatformAdmin(staff.email);
	const today = new Date().toISOString().slice(0, 10);

	return (
		<StaffShell staffEmail={staff.email} active="gifts">
			<div className="space-y-6">
				<PageToolbar
					description={
						canAct
							? "A gift gives an organization Pro for 1, 3 or 12 months, free. The code is shown once, when it is created."
							: "Read-only — creating and revoking gifts requires the platform-admin allowlist."
					}
				/>

				{canAct && (
					<section className="space-y-3">
						<SectionHeading
							title="New gift"
							description="Unredeemed codes expire at the end of the chosen day; the default is 30 days."
						/>
						<NewGiftForm today={today} />
					</section>
				)}

				<section className="space-y-3">
					<SectionHeading title="Gifts" description="Newest first." />
					{first ? (
						<GiftList
							key={`${status ?? "all"}:${first.gifts[0]?.id ?? ""}:${first.nextBefore ?? ""}`}
							status={status}
							initial={first}
							canAct={canAct}
						/>
					) : (
						<p className="text-sm text-destructive">Could not load gifts: {loadError}</p>
					)}
				</section>
			</div>
		</StaffShell>
	);
}
