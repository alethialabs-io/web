// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The sealed legal text lives in @alethialabs/legal, byte-identical to the source its contentHash pins
// (LEGAL_DOCUMENTS in that package). This route only renders it; edit the text there, never here.
// Route segment config must be written in the route file itself, so `dynamic` stays here.
export const dynamic = "force-dynamic";

export { default, metadata } from "@repo/legal/pages/imprint";
