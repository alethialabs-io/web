// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { planMeta, type PlanCatalogEntry } from "@repo/plan-catalog";

/**
 * Everything the enterprise page SAYS, kept apart from how it looks so a test can hold it to the
 * plan catalog (`tests/enterprise-page.test.ts`).
 *
 * The rule for every line here: it is narrower than the design mock wherever the mock claimed
 * something nothing in the product enforces.
 * - Single sign-on is described as what an org can register, never as "leavers lose access when
 *   their account goes": nothing in the console turns email or social sign-in off for an org
 *   today, and SCIM is still "coming soon" in the catalog.
 * - "Signed" is said only of an apply's receipt. The activity record (`lib/authz/activity.ts` in
 *   the console) keeps every denial and every non-read action, but it is not signed.
 * - "Keyless" is said of AWS, GCP and Azure only: Hetzner has no federation, so a scoped token is
 *   stored encrypted (the pricing page's FAQ says the same).
 * - No identity provider is named. SAML 2.0 and OIDC are standards; naming a vendor would read as
 *   a tested integration.
 * - No reply time, SLA figure or customer name.
 */

/** The contact-sales form: the site's one Enterprise form, trials and pilots included (#8257). */
export const CONTACT = "/contact/sales";

/** The access guide in the docs, served on its own domain path, so it opens in a new tab. */
export const ACCESS_DOCS = "/docs/guides/access/organizations";

/** One step of the hero's decision trace. */
export interface TraceStep {
	/** The step's marker: a number, or `=` for the decision. */
	n: string;
	label: string;
	/** The value in full ink. */
	value: string;
	/** A quieter note after the value. */
	note?: string;
}

/** One request, followed from the identity provider to the decision. The deny is the argument. */
export const TRACE_REQUEST: { who: string; action: string; target: string } = {
	who: "contractor@ext",
	action: "destroy",
	target: "project:staging",
};

/** The four steps before the decision. */
export const TRACE_STEPS: TraceStep[] = [
	{ n: "1", label: "Identity", value: "ext-contractors", note: "SAML group from your IdP" },
	{ n: "2", label: "Role", value: "operator", note: "mapped from the group" },
	{ n: "3", label: "Grant", value: "● allow", note: "project:staging" },
	{ n: "4", label: "Policy", value: "○ deny", note: "project:* · destroy" },
];

/** The verdict the trace ends on. */
export const TRACE_DECISION = "Denied: a deny always wins";

/** One auditor's question and the answer Enterprise gives. */
export interface Question {
	q: string;
	a: string;
}

/** Why it matters, told as the three questions an auditor asks. */
export const QUESTIONS: Question[] = [
	{
		q: "“Who can touch production?”",
		a: "Without Enterprise, the answer is a spreadsheet. With it, the answer is your identity provider's groups, mapped to roles, with every grant written down in one place.",
	},
	{
		q: "“Who changed it, and why?”",
		a: "Every apply, every approval and every refused attempt is on the record. Each apply carries a signed receipt you can check without us, and the log exports to your SIEM.",
	},
	{
		q: "“Where do our keys live?”",
		a: "Not with us. On AWS, GCP and Azure the runner mints short-lived credentials for each job, and Enterprise adds a zero-key attestation you can hand to your security review.",
	},
];

/** The four pillars: what Enterprise adds, each with its own small visual. */
export interface Pillar {
	n: string;
	key: "identity" | "access" | "record" | "deployment";
	label: string;
	title: string;
	body: string;
}

/** The pillars, in the order the page tells them. */
export const PILLARS: Pillar[] = [
	{
		n: "01",
		key: "identity",
		label: "Identity",
		title: "One sign-in, set once",
		body: "Single sign-on with OIDC or SAML 2.0. Map your identity provider's groups to roles, so who gets in is decided where your teams already live. SCIM provisioning is coming soon.",
	},
	{
		n: "02",
		key: "access",
		label: "Access",
		title: "Roles you define, down to one action",
		body: "Custom roles and fine-grained policies, down to one action on one project. A deny always wins, so one rule takes destroy away from a contractor, whatever else they were granted.",
	},
	{
		n: "03",
		key: "record",
		label: "Record",
		title: "An audit trail you can hand over",
		body: "Every change and every refused attempt, with who asked and what for. Each apply carries a signed receipt. Export the log to your SIEM, and give your auditors the SOC 2-aligned compliance package.",
	},
	{
		n: "04",
		key: "deployment",
		label: "Deployment",
		title: "Hosted, or inside your walls",
		body: "Use the hosted control plane, or run a single-tenant one inside your own perimeter under a self-managed license. Your data stays where your rules say it must.",
	},
];

/** One example grant in the Access pillar. */
export interface Grant {
	who: string;
	where: string;
	effect: "allow" | "deny";
}

/** The last row is the point: a deny that outranks every allow above it. */
export const GRANTS: Grant[] = [
	{ who: "team:payments", where: "project:prod", effect: "allow" },
	{ who: "dana@acme", where: "project:api", effect: "allow" },
	{ who: "contractor@ext", where: "project:* · destroy", effect: "deny" },
];

/** One line of the Record pillar's example log. */
export interface LogLine {
	time: string;
	action: string;
	target: string;
	who: string;
	/** `receipt` only for an apply: the one record that is signed. */
	outcome: "receipt" | "recorded" | "refused";
}

/** An example activity log, newest first. */
export const LOG: LogLine[] = [
	{ time: "14:02:11", action: "apply", target: "env:prod", who: "dana@acme", outcome: "receipt" },
	{ time: "14:02:09", action: "approve", target: "plan:7f2c", who: "lead@acme", outcome: "recorded" },
	{ time: "13:58:40", action: "destroy", target: "project:staging", who: "contractor@ext", outcome: "refused" },
	{ time: "13:51:02", action: "role.edit", target: "operator", who: "admin@acme", outcome: "recorded" },
];

/** How a pilot runs, in three steps. */
export const PILOT: { title: string; body: string }[] = [
	{ title: "Tell us your shape", body: "Your identity provider, your teams, and where your data has to live." },
	{ title: "Pilot on one team", body: "We set it up with you on real infrastructure, keyless from day one." },
	{ title: "Roll out", body: "Bring the other teams in. Your grants and audit trail come with them." },
];

/* ---------- Pro vs Enterprise, from the plan catalog ---------- */

/** The Enterprise entry of the plan catalog. */
export const ENTERPRISE: PlanCatalogEntry = planMeta("enterprise");

/**
 * The plan Enterprise builds on, found through the catalog's own `inheritsFrom` rather than by
 * id: the published catalog calls Pro `team`, and the next one renames it `pro`.
 */
export const PRO: PlanCatalogEntry | null = ENTERPRISE.inheritsFrom ? planMeta(ENTERPRISE.inheritsFrom) : null;

/** Every feature line a plan's catalog entry lists, across its groups. */
export function catalogItems(plan: PlanCatalogEntry | null): string[] {
	return plan ? plan.included.flatMap((g) => g.items) : [];
}

/**
 * One row of the Pro vs Enterprise table. `enterprise` and `proItems` name catalog lines
 * VERBATIM; the page renders the catalog's own text, so the table changes when the catalog does.
 * `pro` is page copy for what the catalog does not list for Pro, and each one matches the pricing
 * page's comparison matrix.
 */
export interface CompareRow {
	area: string;
	/** Catalog lines from Pro's entry, shown in the Pro column. */
	proItems?: string[];
	/** Page copy for the Pro column, when the catalog has no line for it. */
	pro?: string;
	/** Catalog lines from Enterprise's entry, shown in the Enterprise column. */
	enterprise: string[];
}

/** The table's rows, in the order of the pillars above it. */
export const COMPARE: CompareRow[] = [
	{ area: "Sign-in", pro: "Email and social sign-in", enterprise: ["SSO / SAML", "IdP group → role mapping", "SCIM provisioning (coming soon)"] },
	{ area: "Roles", proItems: ["Built-in roles (owner / admin / operator / viewer)"], enterprise: ["Custom roles (granular RBAC)", "Fine-grained access policies"] },
	{ area: "Record", pro: "No audit log export", enterprise: ["Audit log + export", "Activity history", "Compliance package (SOC2-aligned)"] },
	{ area: "Keys", pro: "Keyless on AWS, GCP and Azure", enterprise: ["Zero-key attestation"] },
	{ area: "Where it runs", pro: "Hosted", enterprise: ["Self-managed license option"] },
	{ area: "Support", pro: "Standard support", enterprise: ["Priority support", "SLA + dedicated support"] },
];

/** A row as the page renders it: only lines the catalog still lists survive. */
export interface ResolvedRow {
	area: string;
	pro: string[];
	enterprise: string[];
}

/**
 * Resolves the table against the catalog. A line the catalog no longer lists is dropped rather
 * than shown, so the page can only ever under-claim; the test fails on the same drift, so the
 * drop is caught rather than silent.
 */
export function compareRows(pro: PlanCatalogEntry | null = PRO, enterprise: PlanCatalogEntry = ENTERPRISE): ResolvedRow[] {
	const proLines = new Set(catalogItems(pro));
	const entLines = new Set(catalogItems(enterprise));
	return COMPARE.map((row) => ({
		area: row.area,
		pro: row.proItems ? row.proItems.filter((l) => proLines.has(l)) : row.pro ? [row.pro] : [],
		enterprise: row.enterprise.filter((l) => entLines.has(l)),
	})).filter((row) => row.enterprise.length > 0);
}
