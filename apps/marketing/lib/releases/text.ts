// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/** One run of a short frontmatter string: plain text, or text written between backticks. */
export interface TextRun {
	text: string;
	code: boolean;
}

/**
 * Splits a one-line frontmatter string (a highlight, an upgrade note) into plain and `code` runs,
 * so a command can be set in mono without allowing markup. An unpaired backtick is kept as text.
 */
export function inlineRuns(value: string): TextRun[] {
	const runs: TextRun[] = [];
	const pattern = /`([^`]+)`/g;
	let last = 0;
	for (const match of value.matchAll(pattern)) {
		const start = match.index;
		if (start > last) runs.push({ text: value.slice(last, start), code: false });
		runs.push({ text: match[1], code: true });
		last = start + match[0].length;
	}
	if (last < value.length) runs.push({ text: value.slice(last), code: false });
	return runs;
}

/** The text of `value` with its backticks removed, for places that cannot set code: the feed. */
export function plainText(value: string): string {
	return inlineRuns(value)
		.map((r) => r.text)
		.join("");
}
