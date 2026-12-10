// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The beta programme as the public repo publishes it: the live evaluation of the beta predicates
 * B1–B9, written by `programme-rollup.mjs --beta-json` and uploaded every hour over one fixed
 * GitHub Release asset (alethialabs-io/alethialabs#9244). Its shape is
 * docs/beta/programme-live.schema.json in that repo.
 *
 * THE URL IS THE CONTRACT. The site reads this one URL and nothing about where the evaluator lives,
 * so moving the programme tooling out of the public repo (alethialabs-io/alethialabs#8056) changes
 * nothing here.
 *
 * This module is the reader and the validator, with no imports, so the sync script runs it under
 * plain tsx. It refuses anything it does not recognise rather than guessing: an unknown state, a
 * per-cloud goal whose cells do not match the cloud list, a link that is not https. The clouds are
 * READ from the document, never listed here: when a cloud joins or leaves the beta, the page follows.
 */

/** The published document. */
export const BETA_PROGRAMME_URL = "https://github.com/alethialabs-io/alethialabs/releases/download/programme-live/beta-programme.json";

/** A predicate's state as the evaluator reports it. `unmeasured` is not met (the evaluator's own rule). */
export type ProgrammeState = "met" | "unmet" | "unmeasured";

/** One piece of evidence: a repository file, a proof bundle, a workflow run or a cited URL. */
export interface ProgrammeEvidence {
	kind: "file" | "bundle" | "run" | "url";
	label: string;
	/** An https link, or null when the evidence is not public (a run in a private repository). */
	url: string | null;
}

/** One checked part of a predicate, with the reason for its state. */
export interface ProgrammePart {
	label: string;
	state: ProgrammeState;
	/** Plain text; `backticks` mark code. */
	reason: string;
	evidence: ProgrammeEvidence[];
}

/** One cloud's verdict on a per-cloud predicate. */
export interface ProgrammeCell {
	cloud: string;
	state: ProgrammeState;
	reason: string;
	evidence: ProgrammeEvidence[];
}

/** One predicate. */
export interface ProgrammePredicate {
	id: string;
	/** The predicate's formal title, as docs/beta/README.md defines it. */
	title: string;
	perCloud: boolean;
	state: ProgrammeState;
	parts: ProgrammePart[];
	/** One per cloud, in the document's cloud order, when `perCloud`; empty otherwise. */
	cells: ProgrammeCell[];
}

/** The whole evaluation at one instant. */
export interface BetaProgramme {
	/** The snapshot instant every age limit is measured from, ISO UTC; null when there was none. */
	derivedAt: string | null;
	/** When the document was written, ISO UTC. */
	publishedAt: string;
	repository: string;
	/** The commit whose evidence was read. */
	commit: string;
	/** The predicates' definition at that commit. */
	definitionUrl: string;
	/** The run that published the document, or null. */
	runUrl: string | null;
	/** The scored clouds, in order. */
	clouds: string[];
	predicates: ProgrammePredicate[];
	/** Findings that made some evidence unreadable: "could not be judged", as distinct from "not met". */
	integrityFailures: string[];
}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/** A plain object, narrowed so its fields can be read. */
type Fields = { [key: string]: unknown };

/** Whether `value` is a plain object. */
function isFields(value: unknown): value is Fields {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `value` as an object, or a thrown error naming `where`. */
function fields(value: unknown, where: string): Fields {
	if (!isFields(value)) throw new Error(`${where} is not an object`);
	return value;
}

/** A non-empty string field. */
function text(o: Fields, key: string, where: string): string {
	const v = o[key];
	if (typeof v !== "string" || v === "") throw new Error(`${where}.${key} is not a non-empty string`);
	return v;
}

/** An array field. */
function list(o: Fields, key: string, where: string): unknown[] {
	const v = o[key];
	if (!Array.isArray(v)) throw new Error(`${where}.${key} is not a list`);
	return v;
}

/** An https URL field, or null when `nullable`. */
function link(o: Fields, key: string, where: string, nullable: boolean): string | null {
	const v = o[key];
	if (v === null && nullable) return null;
	if (typeof v !== "string" || !/^https:\/\/\S+$/.test(v)) throw new Error(`${where}.${key} is not an https URL`);
	return v;
}

/** Whether `value` is one of the three states. */
function isState(value: unknown): value is ProgrammeState {
	return value === "met" || value === "unmet" || value === "unmeasured";
}

/** A state field. */
function state(o: Fields, where: string): ProgrammeState {
	const v = o.state;
	if (!isState(v)) throw new Error(`${where}.state is not met, unmet or unmeasured`);
	return v;
}

/** Whether `value` is an evidence kind. */
function isKind(value: unknown): value is ProgrammeEvidence["kind"] {
	return value === "file" || value === "bundle" || value === "run" || value === "url";
}

/** The evidence list of a part or cell. */
function evidence(o: Fields, where: string): ProgrammeEvidence[] {
	return list(o, "evidence", where).map((raw, i) => {
		const at = `${where}.evidence[${i}]`;
		const e = fields(raw, at);
		if (!isKind(e.kind)) throw new Error(`${at}.kind is unknown`);
		return { kind: e.kind, label: text(e, "label", at), url: link(e, "url", at, true) };
	});
}

/**
 * Checks a parsed document and returns it typed. Throws on anything the schema would refuse that
 * the page relies on, and on a per-cloud predicate whose cells are not exactly the cloud list.
 */
export function readBetaProgramme(value: unknown): BetaProgramme {
	const doc = fields(value, "document");
	if (doc.schemaVersion !== 1) throw new Error("document.schemaVersion is not 1");
	if (doc.kind !== "alethia-beta-programme") throw new Error("document.kind is not alethia-beta-programme");
	const derivedAt = doc.derived_at === null ? null : text(doc, "derived_at", "document");
	if (derivedAt !== null && !ISO_INSTANT.test(derivedAt)) throw new Error("document.derived_at is not an ISO UTC instant");
	const publishedAt = text(doc, "published_at", "document");
	if (!ISO_INSTANT.test(publishedAt)) throw new Error("document.published_at is not an ISO UTC instant");
	const source = fields(doc.source, "document.source");
	const commit = text(source, "commit", "document.source");
	if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("document.source.commit is not a commit SHA");

	const clouds = list(doc, "clouds", "document").map((c, i) => {
		if (typeof c !== "string" || !/^[a-z0-9-]+$/.test(c)) throw new Error(`document.clouds[${i}] is not a cloud slug`);
		return c;
	});
	if (new Set(clouds).size !== clouds.length) throw new Error("document.clouds repeats a cloud");

	const predicates = list(doc, "predicates", "document").map((raw, i): ProgrammePredicate => {
		const where = `document.predicates[${i}]`;
		const p = fields(raw, where);
		const id = text(p, "id", where);
		if (!/^B\d+$/.test(id)) throw new Error(`${where}.id is not B<n>`);
		if (typeof p.per_cloud !== "boolean") throw new Error(`${where}.per_cloud is not a boolean`);
		const parts = list(p, "parts", where).map((rawPart, j): ProgrammePart => {
			const at = `${where}.parts[${j}]`;
			const x = fields(rawPart, at);
			return { label: text(x, "label", at), state: state(x, at), reason: text(x, "reason", at), evidence: evidence(x, at) };
		});
		const cells = list(p, "cells", where).map((rawCell, j): ProgrammeCell => {
			const at = `${where}.cells[${j}]`;
			const x = fields(rawCell, at);
			return { cloud: text(x, "cloud", at), state: state(x, at), reason: text(x, "reason", at), evidence: evidence(x, at) };
		});
		const expected = p.per_cloud ? clouds : [];
		if (cells.map((c) => c.cloud).join() !== expected.join()) throw new Error(`${where}.cells do not match the cloud list`);
		return { id, title: text(p, "title", where), perCloud: p.per_cloud, state: state(p, where), parts, cells };
	});
	if (predicates.length === 0) throw new Error("document.predicates is empty");
	if (new Set(predicates.map((p) => p.id)).size !== predicates.length) throw new Error("document.predicates repeats an id");

	const integrityFailures = list(doc, "integrity_failures", "document").map((f, i) => {
		if (typeof f !== "string") throw new Error(`document.integrity_failures[${i}] is not a string`);
		return f;
	});

	return {
		derivedAt,
		publishedAt,
		repository: text(source, "repository", "document.source"),
		commit,
		definitionUrl: link(source, "definition_url", "document.source", false) ?? "",
		runUrl: link(source, "run_url", "document.source", true),
		clouds,
		predicates,
		integrityFailures,
	};
}
