// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { getEmailConfig } from "@repo/email/config";
import { sendEmail } from "@repo/email/send";
import { RELEASE_CONFIRM_SUBJECT, ReleaseConfirmEmail } from "@/emails/release-confirm";

/**
 * Emails the release-email confirmation link to `to`, on the general (product) stream through the
 * site's usual transport (SES in production). The link carries the token, so it is never logged: the
 * dev fallback logs only that a confirmation was sent.
 */
export async function sendReleaseConfirmEmail(to: string, confirmUrl: string): Promise<void> {
	const config = getEmailConfig();
	await sendEmail({
		from: config.from.general,
		configurationSetName: config.configSet.general,
		to,
		subject: RELEASE_CONFIRM_SUBJECT,
		react: ReleaseConfirmEmail({ confirmUrl }),
		devLog: "release-email confirmation; the link is omitted from logs",
	});
}
