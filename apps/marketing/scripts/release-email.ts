// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Renders one release's email and hands it to Resend as a broadcast. Run by
// .github/workflows/release-email.yml, from apps/marketing:
//
//   tsx scripts/release-email.ts --number 0.3 [--send] [--out rendered/]
//
// Without --send it creates (or refreshes) a DRAFT broadcast for a person to review in Resend. With
// --send it sends, once: lib/releases/broadcast.ts refuses a release whose broadcast is not a draft.
// With --render-only it touches no network and only writes the rendered email to --out.
//
// Reads RESEND_RELEASES_API_KEY, RESEND_RELEASES_SEGMENT_ID and RESEND_RELEASES_FROM (and optionally
// RESEND_RELEASES_REPLY_TO) from the environment. It never prints any of them.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { AlreadySentError, publishReleaseBroadcast } from "../lib/releases/broadcast";
import { readRelease, RELEASES_CONTENT_DIR } from "../lib/releases/content";
import { renderReleaseEmail } from "../lib/releases/release-email";
import { createResendClient } from "../lib/releases/resend";

const sendingEnv = z.object({
	RESEND_RELEASES_API_KEY: z.string().trim().min(1, "RESEND_RELEASES_API_KEY is not set"),
	RESEND_RELEASES_SEGMENT_ID: z.string().trim().min(1, "RESEND_RELEASES_SEGMENT_ID is not set"),
	RESEND_RELEASES_FROM: z.string().trim().min(3, "RESEND_RELEASES_FROM is not set"),
	RESEND_RELEASES_REPLY_TO: z.string().trim().optional(),
});

/** Parses the command line, renders the release, and drafts or sends it. Exits non-zero on any refusal. */
async function main(): Promise<void> {
	const { values } = parseArgs({
		options: {
			number: { type: "string" },
			send: { type: "boolean", default: false },
			"render-only": { type: "boolean", default: false },
			out: { type: "string" },
		},
		strict: true,
	});
	if (!values.number) throw new Error("--number is required, e.g. --number 0.3");

	const release = await readRelease(values.number, path.resolve(process.cwd(), RELEASES_CONTENT_DIR));
	const email = await renderReleaseEmail(release);
	console.log(`release ${release.number}: "${email.subject}" (broadcast ${email.name})`);

	if (values.out) {
		const dir = path.resolve(process.cwd(), values.out);
		await mkdir(dir, { recursive: true });
		await writeFile(path.join(dir, `${email.name}.html`), email.html, "utf8");
		await writeFile(path.join(dir, `${email.name}.txt`), email.text, "utf8");
		console.log(`rendered to ${dir}`);
	}
	if (values["render-only"] === true) return;

	const env = sendingEnv.safeParse(process.env);
	if (!env.success) throw new Error(env.error.issues.map((i) => i.message).join("; "));
	const client = createResendClient(env.data.RESEND_RELEASES_API_KEY);
	const result = await publishReleaseBroadcast(
		client,
		email,
		{
			segmentId: env.data.RESEND_RELEASES_SEGMENT_ID,
			from: env.data.RESEND_RELEASES_FROM,
			...(env.data.RESEND_RELEASES_REPLY_TO ? { replyTo: env.data.RESEND_RELEASES_REPLY_TO } : {}),
		},
		values.send === true,
	);
	switch (result.kind) {
		case "drafted":
			console.log(`created draft broadcast ${result.id}. Review it in Resend, then run again with send=true.`);
			break;
		case "updated":
			console.log(`updated draft broadcast ${result.id} with this render. Nothing was sent.`);
			break;
		case "sent":
			console.log(`sent broadcast ${result.id}.`);
			break;
	}
}

main().catch((err: unknown) => {
	const message = err instanceof Error ? err.message : String(err);
	console.error(err instanceof AlreadySentError ? `refused: ${message}` : `failed: ${message}`);
	process.exit(1);
});
