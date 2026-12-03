// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { Heading, Link, Text } from "@react-email/components";
import { EmailLayout } from "@repo/email/components/layout";
import { footerLegalLink } from "@repo/email/components/footer";
import { primaryButton, text } from "@repo/email/components/theme";

/** The double-opt-in email's subject. */
export const RELEASE_CONFIRM_SUBJECT = "Confirm your Alethia release emails";

/** Props for {@link ReleaseConfirmEmail}. */
export interface ReleaseConfirmEmailProps {
	/** The link that confirms the subscription. */
	confirmUrl: string;
}

/**
 * The double-opt-in email for release emails: one button that confirms, and a line saying that doing
 * nothing subscribes nobody. Sent on the transactional stream, because it is the answer to a request.
 */
export function ReleaseConfirmEmail({ confirmUrl }: ReleaseConfirmEmailProps) {
	return (
		<EmailLayout
			preview="Confirm that you want one email per Alethia release."
			legal={
				<>
					Someone entered this address in the release-email box on{" "}
					<Link href="https://alethialabs.io/releases" style={footerLegalLink}>
						alethialabs.io
					</Link>
					. If it was not you, ignore this email and you will not hear from us.
				</>
			}
		>
			<Text style={text.eyebrow}>Release emails</Text>
			<Heading as="h2" style={text.heading}>
				Confirm your subscription.
			</Heading>
			<Text style={text.body}>
				You asked for an email when a new Alethia release ships. One email per release, no marketing, and every one has a
				one-click unsubscribe.
			</Text>
			<Link href={confirmUrl} style={primaryButton}>
				Confirm release emails
			</Link>
			<Text style={{ ...text.body, marginTop: "24px" }}>The link works for 7 days. Until you open it, nothing is stored.</Text>
		</EmailLayout>
	);
}
