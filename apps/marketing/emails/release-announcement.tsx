// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The release email (approved design: out/release-canvas/project/ReleaseEmail.dc.html), generic
// version. The "for your organization" runner box in the design is a later phase and is not here:
// every recipient, public subscriber or console user, gets the same email.
//
// It is sent through Amazon SES with ListManagementOptions (contact list `alethia`, topic `releases`),
// so the unsubscribe link is SES's own placeholder, which SES replaces per recipient with a link that
// opts them out, and SES adds the one-click List-Unsubscribe headers itself. This file only imports
// @react-email/components (and one dependency-free helper), so the send workflow can render it outside Next.

import { Body, Container, Head, Heading, Html, Link, Preview, Section, Text } from "@react-email/components";
import { numeralScale } from "../lib/releases/version";

/** SES replaces this with the recipient's own unsubscribe link, when the send names a contact list. */
export const SES_UNSUBSCRIBE_URL = "{{amazonSESUnsubscribeUrl}}";

/** The design's palette (ReleaseEmail.dc.html). Email-safe hex, light only. */
const C = {
	canvas: "#F0F0F0",
	surface: "#FFFFFF",
	footer: "#FAFAFA",
	border: "#E5E5E5",
	ink: "#171717",
	inkForeground: "#FAFAFA",
	body: "#404040",
	muted: "#525252",
	faint: "#6B6B6B",
} as const;

/** Type voices from the design, each with a system fallback (web fonts are unreliable in email). */
const F = {
	sans: "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
	display: "'Space Grotesk', Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
	mono: "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
} as const;

/** What one release email says. Everything comes from the release post's frontmatter. */
export interface ReleaseAnnouncementEmailProps {
	/** The release's full label, `Alethia 1.0 Beta 1` (releaseLabel). */
	label: string;
	/** The release's short form, `Beta 1` (releaseLabel), drawn large. */
	short: string;
	/** The release title, `Deletes that cannot catch you out`. */
	title: string;
	/** The inbox preheader: the post's summary. */
	summary: string;
	/** Up to three lines of what changes for the reader. */
	highlights: string[];
	/** The release post, `https://alethialabs.io/releases/1.0.0-beta.1`. */
	postUrl: string;
	/** The next release's full label, `Alethia 1.0 Beta 2`, for the closing line; absent when not known. */
	nextLabel?: string;
	/** Where the goals for the next release are, `https://alethialabs.io/releases`. */
	followUrl: string;
	/** The Privacy Policy, which says why this email is sent and how to stop it. */
	privacyUrl: string;
	/** The unsubscribe link. Defaults to SES's placeholder. */
	unsubscribeUrl?: string;
}

/** The [·] mark, inline. Clients that strip SVG show the wordmark beside it alone. */
function Mark() {
	return (
		<svg width={20} height={20} viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ display: "inline-block", verticalAlign: "middle" }}>
			<path d="M11 6 H6.5 V26 H11" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
			<path d="M21 6 H25.5 V26 H21" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
			<circle cx={16} cy={16} r={2.9} fill={C.ink} />
		</svg>
	);
}

/** The release email: header, the short form, the title, three highlights, the link, the footer. */
export function ReleaseAnnouncementEmail({
	label,
	short,
	title,
	summary,
	highlights,
	postUrl,
	nextLabel,
	followUrl,
	privacyUrl,
	unsubscribeUrl = SES_UNSUBSCRIBE_URL,
}: ReleaseAnnouncementEmailProps) {
	return (
		<Html lang="en">
			<Head>
				<meta name="color-scheme" content="light" />
				<meta name="supported-color-schemes" content="light" />
			</Head>
			<Preview>{summary}</Preview>
			<Body style={{ margin: 0, padding: "40px 12px", backgroundColor: C.canvas, fontFamily: F.sans, color: C.ink }}>
				<Container style={{ maxWidth: "600px", margin: "0 auto", backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
					<Section style={{ padding: "24px 32px", borderBottom: `1px solid ${C.border}` }}>
						<table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: "collapse" }}>
							<tbody>
								<tr>
									<td style={{ verticalAlign: "middle" }}>
										<Link href="https://alethialabs.io" style={{ color: C.ink, textDecoration: "none" }}>
											<Mark />
											<span style={{ fontFamily: F.display, fontWeight: 600, fontSize: "16px", verticalAlign: "middle", marginLeft: "10px" }}>Alethia</span>
										</Link>
									</td>
									<td style={{ verticalAlign: "middle", textAlign: "right", fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.14em", color: C.faint }}>
										{`RELEASE ${short.toUpperCase()}`}
									</td>
								</tr>
							</tbody>
						</table>
					</Section>

					<Section style={{ padding: "32px" }}>
						<Text
							style={{
								margin: "0 0 18px",
								fontFamily: F.display,
								fontWeight: 500,
								fontSize: `${Math.round(96 * numeralScale(short.length))}px`,
								whiteSpace: "nowrap",
								lineHeight: "0.85",
								letterSpacing: "-0.05em",
								color: C.ink,
							}}
						>
							{short}
						</Text>
						<Heading
							as="h1"
							style={{
								margin: "0 0 18px",
								fontFamily: F.display,
								fontWeight: 600,
								fontSize: "30px",
								lineHeight: "1.1",
								letterSpacing: "-0.02em",
								color: C.ink,
							}}
						>
							{title}
						</Heading>
						<Text style={{ margin: "0 0 12px", fontSize: "16px", lineHeight: "1.6", color: C.body }}>
							{`${label} is out. Here is what changes for you:`}
						</Text>
						<ul style={{ margin: "0 0 24px", paddingLeft: "18px", fontSize: "15px", lineHeight: "1.55", color: C.ink }}>
							{highlights.map((line) => (
								<li key={line} style={{ margin: "0 0 8px" }}>
									{line}
								</li>
							))}
						</ul>
						<Link
							href={postUrl}
							style={{
								display: "inline-block",
								backgroundColor: C.ink,
								color: C.inkForeground,
								padding: "12px 20px",
								fontSize: "14.5px",
								fontWeight: 500,
								textDecoration: "none",
							}}
						>
							Read the release
						</Link>
						<Text style={{ margin: "24px 0 0", fontSize: "13.5px", lineHeight: "1.55", color: C.muted }}>
							{nextLabel ? `Next is ${nextLabel}. It ships when its goals are met, not on a date. ` : "The next release ships when its goals are met, not on a date. "}
							<Link href={followUrl} style={{ color: C.ink, textDecoration: "underline" }}>
								Follow along
							</Link>
							.
						</Text>
					</Section>

					<Section style={{ padding: "20px 32px", borderTop: `1px solid ${C.border}`, backgroundColor: C.footer }}>
						<Text style={{ margin: 0, fontSize: "12px", lineHeight: "1.6", color: C.faint }}>
							You get this because you have an Alethia account or subscribed on our Releases page.
							One email per release. Our{" "}
							<Link href={privacyUrl} style={{ color: C.muted, textDecoration: "underline" }}>
								Privacy Policy
							</Link>{" "}
							covers release emails since 4 December 2026.
							<br />
							<Link href={unsubscribeUrl} style={{ color: C.muted, textDecoration: "underline" }}>
								Unsubscribe
							</Link>{" "}
							· Alethia Labs, Sofia, Bulgaria
						</Text>
					</Section>
				</Container>
			</Body>
		</Html>
	);
}
