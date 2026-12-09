// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { type CatalogLocale, localizePlan, planMeta, type PlanCatalogEntry } from "@repo/plan-catalog";
import copy from "@/i18n/messages/en/enterprise.json";

/**
 * Everything the enterprise page SAYS, kept apart from how it looks so a test can hold it to the
 * plan catalog (`tests/enterprise-page.test.ts`).
 *
 * The words live in the `enterprise` message catalogue (`i18n/messages/{en,bg}/enterprise.json`);
 * the page renders them in the visitor's language by key. The constants below read the ENGLISH
 * catalogue, so the test holds the source copy, and the parity test holds Bulgarian to its keys.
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
	/** The step's key in `enterprise.trace.steps`. */
	key: "identity" | "role" | "grant" | "policy";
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
	{ n: "1", key: "identity", label: copy.trace.steps.identity.label, value: "ext-contractors", note: copy.trace.steps.identity.note },
	{ n: "2", key: "role", label: copy.trace.steps.role.label, value: "operator", note: copy.trace.steps.role.note },
	{ n: "3", key: "grant", label: copy.trace.steps.grant.label, value: "● allow", note: "project:staging" },
	{ n: "4", key: "policy", label: copy.trace.steps.policy.label, value: "○ deny", note: "project:* · destroy" },
];

/** The verdict the trace ends on. */
export const TRACE_DECISION: string = copy.trace.verdict;

/** One auditor's question and the answer Enterprise gives. */
export interface Question {
	/** The question's key in `enterprise.why.questions`. */
	key: "who" | "changed" | "keys";
	q: string;
	a: string;
}

/** Why it matters, told as the three questions an auditor asks. */
export const QUESTIONS: Question[] = [
	{ key: "who", ...copy.why.questions.who },
	{ key: "changed", ...copy.why.questions.changed },
	{ key: "keys", ...copy.why.questions.keys },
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
	{ n: "01", key: "identity", ...copy.pillars.identity },
	{ n: "02", key: "access", ...copy.pillars.access },
	{ n: "03", key: "record", ...copy.pillars.record },
	{ n: "04", key: "deployment", ...copy.pillars.deployment },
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

/** How a pilot runs, in three steps, each with its key in `enterprise.pilot.steps`. */
export const PILOT: { key: "shape" | "pilot" | "rollout"; title: string; body: string }[] = [
	{ key: "shape", ...copy.pilot.steps.shape },
	{ key: "pilot", ...copy.pilot.steps.pilot },
	{ key: "rollout", ...copy.pilot.steps.rollout },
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
	/** The row's key in `enterprise.compare.areas`. */
	key: CompareKey;
	area: string;
	/** Catalog lines from Pro's entry, shown in the Pro column. */
	proItems?: string[];
	/** Page copy for the Pro column, when the catalog has no line for it. */
	pro?: string;
	/** The key of `pro` in `enterprise.compare.pro`; set exactly when `pro` is. */
	proKey?: ProCopyKey;
	/** Catalog lines from Enterprise's entry, shown in the Enterprise column. */
	enterprise: string[];
}

/** A row of the Pro vs Enterprise table, by its key in `enterprise.compare.areas`. */
export type CompareKey = keyof typeof copy.compare.areas;

/** A Pro-column line the page writes itself, by its key in `enterprise.compare.pro`. */
export type ProCopyKey = keyof typeof copy.compare.pro;

/** The table's rows, in the order of the pillars above it. */
export const COMPARE: CompareRow[] = [
	{ key: "signIn", area: copy.compare.areas.signIn, pro: copy.compare.pro.signIn, proKey: "signIn", enterprise: ["SSO / SAML", "IdP group → role mapping", "SCIM provisioning (coming soon)"] },
	{ key: "roles", area: copy.compare.areas.roles, proItems: ["Built-in roles (owner / admin / operator / viewer)"], enterprise: ["Custom roles (granular RBAC)", "Fine-grained access policies"] },
	{ key: "record", area: copy.compare.areas.record, pro: copy.compare.pro.record, proKey: "record", enterprise: ["Audit log + export", "Activity history", "Compliance package (SOC2-aligned)"] },
	{ key: "keys", area: copy.compare.areas.keys, pro: copy.compare.pro.keys, proKey: "keys", enterprise: ["Zero-key attestation"] },
	{ key: "where", area: copy.compare.areas.where, pro: copy.compare.pro.where, proKey: "where", enterprise: ["Self-managed license option"] },
	{ key: "support", area: copy.compare.areas.support, pro: copy.compare.pro.support, proKey: "support", enterprise: ["Priority support", "SLA + dedicated support"] },
];

/** A row as the page renders it: only lines the catalog still lists survive. */
export interface ResolvedRow {
	key: CompareKey;
	area: string;
	pro: string[];
	/** Set when the Pro cell is the page's own copy, so the page can render it in the visitor's language. */
	proKey: ProCopyKey | null;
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
		key: row.key,
		area: row.area,
		pro: row.proItems ? row.proItems.filter((l) => proLines.has(l)) : row.pro ? [row.pro] : [],
		proKey: row.proItems ? null : (row.proKey ?? null),
		enterprise: row.enterprise.filter((l) => entLines.has(l)),
	})).filter((row) => row.enterprise.length > 0);
}

/** `plan`'s feature lines, each mapped to its wording in `locale` (the catalog's own translation). */
function lineWordings(plan: PlanCatalogEntry | null, locale: CatalogLocale): Map<string, string> {
	const out = new Map<string, string>();
	if (!plan) return out;
	const localized = localizePlan(plan, locale);
	plan.included.forEach((group, g) => {
		group.items.forEach((line, i) => {
			const wording = localized.included[g]?.items[i];
			if (wording) out.set(line, wording);
		});
	});
	return out;
}

/**
 * Words a catalog line of the compare table in `locale`. The table resolves rows against the
 * English catalog (so a line the catalog drops is dropped here); this then shows each surviving
 * line as the catalog words it in the visitor's language, matched by its place in the same group.
 * A line with no translation is shown as the catalog's English.
 */
export function catalogLineIn(locale: CatalogLocale): (line: string) => string {
	if (locale === "en") return (line) => line;
	const wordings = new Map([...lineWordings(PRO, locale), ...lineWordings(ENTERPRISE, locale)]);
	return (line) => wordings.get(line) ?? line;
}
