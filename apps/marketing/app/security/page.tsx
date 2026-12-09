// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The page's TEXT lives in @alethialabs/legal (pages/security-text), where docs/legal/legal-set.json checks
// its claims against the product code; this file keeps only the site's layout. Edit the words there.

import type { Metadata } from "next";
import Link from "next/link";
import { mono, Wrap } from "@repo/brand/site-primitives";
import { SiteShell } from "@/components/site/site-shell";
import { SECURITY_PAGE, type SecurityInline } from "@repo/legal/pages/security-text";
import { Block, Card, Cell, EditorialStatement, RowHead, TableBox } from "@/components/landing/editorial";

export const metadata: Metadata = SECURITY_PAGE.metadata;

/** Renders one run of inline text: words, an address in mono, or a site link. */
function Inline({ run, linkClass }: { run: SecurityInline; linkClass: string }) {
	if (typeof run === "string") return <>{run}</>;
	if (run.href.startsWith("mailto:")) {
		return <a href={run.href} className={linkClass} style={mono}>{run.text}</a>;
	}
	return <Link href={run.href} className={linkClass}>{run.text}</Link>;
}

/** The public security page: the site's layout around the text from @repo/legal. */
export default function SecurityPage() {
	const { statement, ledger, cards, related } = SECURITY_PAGE;
	return (
		<SiteShell>
			<EditorialStatement lead={statement.lead} rest={statement.rest} />

			<Block label={ledger.label}>
				<TableBox caption={ledger.caption} columns={[...ledger.columns]} minWidth={640}>
					{ledger.rows.map((row) => (
						<tr key={row.cloud}>
							<RowHead>{row.cloud}</RowHead>
							<Cell>{row.access}</Cell>
							<Cell tone={row.holdsNothing ? "strong" : undefined}>{row.stored}</Cell>
							<Cell>{row.revoke}</Cell>
						</tr>
					))}
				</TableBox>
				<div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
					{cards.map((card) => (
						<Card key={card.label} label={card.label}>
							{card.body.map((run, i) => (
								<Inline key={i} run={run} linkClass="text-text-primary" />
							))}
						</Card>
					))}
				</div>
			</Block>

			<section aria-label={related.label} className="pb-20 max-[640px]:pb-14">
				<Wrap>
					<div className="grid gap-4 pt-6" style={{ borderTop: "1px solid var(--border)" }}>
						<p className="m-0 text-ui-sm text-text-tertiary" style={mono}>
							{related.lastUpdated}
						</p>
						<ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
							{related.links.map((doc) => (
								<li key={doc.href}>
									<Link href={doc.href} className="text-ui-sm text-text-secondary no-underline hover:text-text-primary">
										{doc.label}
									</Link>
								</li>
							))}
						</ul>
						<p className="m-0 max-w-[64ch] text-ui-sm leading-[1.6] text-text-tertiary">
							{related.note.map((run, i) => (
								<Inline key={i} run={run} linkClass="text-text-secondary" />
							))}
						</p>
					</div>
				</Wrap>
			</section>
		</SiteShell>
	);
}
