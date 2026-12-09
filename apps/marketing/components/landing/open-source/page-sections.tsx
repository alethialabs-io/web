// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslations } from "next-intl";
import { CommandBlock } from "@repo/brand/site-command-block";
import { mono } from "@repo/brand/site-primitives";
import {
	ActionLink,
	Actions,
	Block,
	Card,
	Cell,
	EditorialStatement,
	RowHead,
	Rows,
	RuleHead,
	TableBox,
	type Row,
} from "@/components/landing/editorial";

/**
 * The /open-source page, editorial: one statement with the install command, an honest table of
 * what is open and what is commercial, the ways to run it, and the licence.
 */

const REPO_URL = "https://github.com/alethialabs-io/alethialabs";

/**
 * The self-host installer, the one place the site spells it.
 *
 * It depends on the `get.alethialabs.io/self-host` route serving `deploy/install.sh`; if that
 * route moves or stops answering, this command breaks for everyone who copies it.
 */
export const SELF_HOST_INSTALL_COMMAND = "curl -fsSL https://get.alethialabs.io/self-host | sh";

/**
 * The rows of the open/commercial table, by their keys in `openSource.open.parts`; the words are
 * in the catalogue. The CLI has no Enterprise line: nothing extra is licensed (the cell reads "—").
 *
 * The split follows /docs/editions/feature-matrix: SSO, custom roles, audit export, alerting and
 * the managed runner pool are the licensed rows; everything else is AGPL.
 */
const PARTS = ["console", "cli", "runner", "identity", "record"] as const;

/**
 * The four documented ways to run a self-hosted control plane, by their keys in
 * `openSource.ways.rows`. The tool names (`k`) are not translated; the one-click row has no tool
 * name, so its `k` is a word, in the catalogue (`rows.oneClick.k`). The OpenTofu row is scoped to
 * the per-cloud stacks on purpose: the one-click templates open 22/80/443.
 */
const WAYS = [
	{ key: "compose", k: "Docker Compose", href: "/docs/self-host" },
	{ key: "tofu", k: "OpenTofu", href: "/docs/self-host/terraform" },
	{ key: "helm", k: "Helm", href: "/docs/self-host/helm" },
	{ key: "oneClick", k: null, href: "/docs/self-host/one-click" },
] as const;

/** The opening statement, the install command, the two actions and the language switch. */
function Opening() {
	const t = useTranslations("openSource.opening");
	return (
		<EditorialStatement lead={t("lead")} rest={t("rest")}>
			<div className="min-w-0 max-w-[640px]">
				<CommandBlock command={SELF_HOST_INSTALL_COMMAND} />
			</div>
			<Actions>
				<ActionLink link={{ label: t("guide"), href: "/docs/self-host", external: true }} />
				<ActionLink variant="outline" link={{ label: t("github"), href: REPO_URL, external: true }} />
			</Actions>
		</EditorialStatement>
	);
}

/** What is AGPL and what is commercial, part by part, and where the boundary is enforced. */
function WhatIsOpen() {
	const t = useTranslations("openSource.open");
	return (
		<Block label={t("title")}>
			<RuleHead title={t("title")} action={{ label: t("editions"), href: "/docs/editions", external: true }} />
			<TableBox caption={t("caption")} columns={[t("part"), t("openColumn"), t("enterpriseColumn")]} minWidth={560}>
				{PARTS.map((part) => (
					<tr key={part}>
						<RowHead>{t(`parts.${part}.name`)}</RowHead>
						<Cell tone="strong">{t(`parts.${part}.open`)}</Cell>
						{part === "cli" ? (
							<Cell tone="quiet">
								<span aria-hidden="true">—</span>
								<span className="sr-only">{t("nothing")}</span>
							</Cell>
						) : (
							<Cell>{t(`parts.${part}.enterprise`)}</Cell>
						)}
					</tr>
				))}
			</TableBox>
			<p className="m-0 mt-3.5 text-sm text-text-secondary">
				{t.rich("boundary", { mono: (chunks) => <span style={mono}>{chunks}</span> })}
			</p>
		</Block>
	);
}

/** The ways to run it, as ruled link rows into the self-hosting guides. */
function WaysToRun() {
	const t = useTranslations("openSource.ways");
	const rows: Row[] = WAYS.map((w) => ({ d: t(`rows.${w.key}.d`), k: w.k ?? t("rows.oneClick.k"), t: t(`rows.${w.key}.t`), href: w.href }));
	return (
		<Block label={t("title")}>
			<RuleHead title={t("title")} action={{ label: t("allGuides"), href: "/docs/self-host", external: true }} />
			<Rows rows={rows} />
		</Block>
	);
}

/** The licence, and the hosted service for anyone who would rather not run it. */
function LicenceAndHosted() {
	const t = useTranslations("openSource.licence");
	return (
		<Block label={t("blockLabel")}>
			<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
				<Card label={t("label")} title="GNU AGPL-3.0">
					{t("body")}
				</Card>
				<Card
					label={t("hostedLabel")}
					title={t("hostedTitle")}
					action={<ActionLink variant="outline" link={{ label: t("pricing"), href: "/pricing" }} />}
				>
					{t("hostedBody")}
				</Card>
			</div>
		</Block>
	);
}

/** All sections of the /open-source page, in order. */
export function OpenSourceSections() {
	return (
		<>
			<Opening />
			<WhatIsOpen />
			<WaysToRun />
			<LicenceAndHosted />
		</>
	);
}
