// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { StatusBadge, type StatusTier } from "@repo/ui/status-badge";
import type { GiftState } from "@/lib/platform/gifts";

/**
 * The tier each gift state reads as. Explicit, because an unmapped status renders `idle` and an open
 * code and a revoked one would look alike.
 */
const TIER: Record<GiftState, StatusTier> = {
	issued: "pending",
	redeemed: "active",
	revoked: "failed",
	expired: "disabled",
};

/** A gift's state as a status pill. */
export function GiftStateBadge({ state }: { state: GiftState }) {
	return <StatusBadge status={state} tier={TIER[state]} label={state} />;
}
