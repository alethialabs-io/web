"use client";
// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { formatDate } from "@repo/format";
import { Button } from "@repo/ui/button";
import { EmptyState } from "@repo/ui/empty";
import { SegmentedControl } from "@repo/ui/segmented-control";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/table";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { loadGiftPageAction } from "@/app/gifts/actions";
import {
	GIFT_PLAN_LABEL,
	GIFT_STATES,
	type GiftPage,
	type GiftState,
	type GiftView,
} from "@/lib/platform/gifts";
import { GiftStateBadge } from "./gift-state-badge";
import { RevokeGiftButton } from "./revoke-gift-dialog";

type Filter = GiftState | "all";

const FILTERS: { value: Filter; label: string }[] = [
	{ value: "all", label: "All" },
	...GIFT_STATES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) })),
];

/** "1 month" / "3 months". */
function term(months: number): string {
	return months === 1 ? "1 month" : `${months} months`;
}

/**
 * The gift list: a status filter (server-side, through `?status=`), newest first, and "Load more"
 * along the console's keyset cursor. No counts: the list's size is its rows. `canAct` shows Revoke
 * on the gifts that can still be revoked.
 */
export function GiftList({
	status,
	initial,
	canAct,
}: {
	status: GiftState | undefined;
	initial: GiftPage;
	canAct: boolean;
}) {
	const router = useRouter();
	// The pages loaded past the first. The page keys this component on the filter and the first page,
	// so a filter change or a new gift starts over from the server's first page.
	const [extra, setExtra] = useState<GiftView[]>([]);
	const [next, setNext] = useState<string | null>(initial.nextBefore);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const rows = [...initial.gifts, ...extra];

	/** Appends the next page. */
	async function loadMore() {
		if (!next) return;
		setLoading(true);
		setError(null);
		const res = await loadGiftPageAction({ status, before: next });
		setLoading(false);
		if (!res.ok || !res.page) {
			setError(res.error ?? "Could not load more gifts");
			return;
		}
		const page = res.page;
		setExtra((prev) => [...prev, ...page.gifts]);
		setNext(page.nextBefore);
	}

	/** Moves to another status filter. */
	function filterTo(value: Filter) {
		router.push(value === "all" ? "/gifts" : `/gifts?status=${value}`);
	}

	return (
		<div className="space-y-3">
			<SegmentedControl<Filter>
				label="Status"
				options={FILTERS}
				value={status ?? "all"}
				onChange={filterTo}
			/>
			{rows.length === 0 ? (
				<EmptyState title={status ? `No ${status} gifts` : "No gifts yet"} />
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Gift</TableHead>
							<TableHead>State</TableHead>
							<TableHead>Created</TableHead>
							<TableHead>Expires</TableHead>
							<TableHead>Outcome</TableHead>
							{canAct && <TableHead />}
						</TableRow>
					</TableHeader>
					<TableBody>
						{rows.map((g) => (
							<TableRow key={g.id} data-list-item>
								<TableCell>
									<div className="font-medium">
										{GIFT_PLAN_LABEL} · {term(g.termMonths)}
										{g.seats ? ` · ${g.seats} seats` : ""}
									</div>
									<div className="font-mono text-xs text-muted-foreground">{g.id}</div>
									{g.note && <p className="mt-1 text-xs text-muted-foreground">“{g.note}”</p>}
								</TableCell>
								<TableCell>
									<GiftStateBadge state={g.state} />
								</TableCell>
								<TableCell>
									<div>{formatDate(g.createdAt, "date", "UTC")}</div>
									<div className="text-xs text-muted-foreground">{g.createdByEmail}</div>
								</TableCell>
								<TableCell>{formatDate(g.expiresAt, "date", "UTC")}</TableCell>
								<TableCell className="text-xs text-muted-foreground">
									<Outcome gift={g} />
								</TableCell>
								{canAct && (
									<TableCell className="text-right">
										{g.state === "issued" && (
											<RevokeGiftButton
												giftId={g.id}
												summary={`this ${term(g.termMonths)} ${GIFT_PLAN_LABEL} gift`}
												onRevoked={() => {
													setExtra([]);
													setNext(initial.nextBefore);
													router.refresh();
												}}
											/>
										)}
									</TableCell>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
			{error && <p className="text-sm text-destructive">{error}</p>}
			{next && (
				<Button type="button" variant="outline" size="sm" pending={loading} onClick={() => void loadMore()}>
					Load more
				</Button>
			)}
		</div>
	);
}

/** Who redeemed or revoked the gift, and when. */
function Outcome({ gift }: { gift: GiftView }) {
	if (gift.redeemedAt) {
		return (
			<>
				redeemed {formatDate(gift.redeemedAt, "date", "UTC")}
				{gift.redeemedOrgId && (
					<>
						{" by "}
						<Link href={`/orgs/${gift.redeemedOrgId}`} className="hover:underline">
							org
						</Link>
					</>
				)}
			</>
		);
	}
	if (gift.revokedAt) {
		return (
			<>
				revoked {formatDate(gift.revokedAt, "date", "UTC")}
				{gift.revokedByEmail ? ` by ${gift.revokedByEmail}` : ""}
			</>
		);
	}
	if (gift.recipientEmail) return <>for {gift.recipientEmail}</>;
	return <>—</>;
}
