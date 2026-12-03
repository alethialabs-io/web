// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// Renders one release's email and sends it through Amazon SES. Run by
// .github/workflows/release-email.yml, from apps/marketing:
//
//   tsx scripts/release-email.ts --version 1.0.0-beta.1 --render-only --out rendered
//   tsx scripts/release-email.ts --version 1.0.0-beta.1 --mode review --review-to "a@alethialabs.io"
//   tsx scripts/release-email.ts --version 1.0.0-beta.1 --mode send --max-recipients 500
//
// review  sends to at most three @alethialabs.io addresses, marked [Review]. It never reads the list.
// send    lists the contacts opted in to `releases`, refuses more than --max-recipients, claims the git
//         tag release-email/<version> (a second send of the same release is refused), and sends, two
//         per second at most, stopping at the first SES error that is not about one recipient.
//
// Reads ALETHIA_SES_REGION, ALETHIA_SES_ACCESS_KEY_ID, ALETHIA_SES_SECRET_ACCESS_KEY,
// ALETHIA_SES_CONTACT_LIST and ALETHIA_SES_RELEASES_CONFIG_SET, and for `send` GITHUB_TOKEN,
// GITHUB_REPOSITORY and GITHUB_SHA. It prints counts, never a credential or an address.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { readRelease, RELEASES_CONTENT_DIR } from "../lib/releases/content";
import { getNextRelease } from "../lib/releases/live-goals";
import { renderReleaseEmail } from "../lib/releases/release-email";
import {
	collectOptedIn,
	DEFAULT_MAX_RECIPIENTS,
	maxRecipientsSchema,
	reviewRecipientsSchema,
	sendToRecipients,
} from "../lib/releases/send";
import { createReleaseSes, RELEASES_TOPIC, sesClient } from "../lib/releases/ses";
import { claimReleaseTag } from "../lib/releases/tag-guard";

const sesEnv = z.object({
	ALETHIA_SES_REGION: z.string().trim().min(1, "ALETHIA_SES_REGION is not set"),
	ALETHIA_SES_ACCESS_KEY_ID: z.string().trim().min(1, "ALETHIA_SES_ACCESS_KEY_ID is not set"),
	ALETHIA_SES_SECRET_ACCESS_KEY: z.string().trim().min(1, "ALETHIA_SES_SECRET_ACCESS_KEY is not set"),
	ALETHIA_SES_CONTACT_LIST: z.string().trim().min(1, "ALETHIA_SES_CONTACT_LIST is not set"),
	ALETHIA_SES_RELEASES_CONFIG_SET: z.string().trim().min(1, "ALETHIA_SES_RELEASES_CONFIG_SET is not set"),
});

const githubEnv = z.object({
	GITHUB_TOKEN: z.string().min(1, "GITHUB_TOKEN is not set"),
	GITHUB_REPOSITORY: z.string().min(1, "GITHUB_REPOSITORY is not set"),
	GITHUB_SHA: z.string().min(1, "GITHUB_SHA is not set"),
});

/** The first issue of a failed parse, as one line. */
function firstIssue(error: z.ZodError): string {
	return error.issues.map((i) => i.message).join("; ");
}

/** Parses the command line, renders the release, and runs the chosen mode. Exits non-zero on any refusal. */
async function main(): Promise<void> {
	const { values } = parseArgs({
		options: {
			version: { type: "string" },
			mode: { type: "string", default: "review" },
			"review-to": { type: "string", default: "" },
			"max-recipients": { type: "string", default: String(DEFAULT_MAX_RECIPIENTS) },
			"render-only": { type: "boolean", default: false },
			out: { type: "string" },
		},
		strict: true,
	});
	if (!values.version) throw new Error("--version is required, e.g. --version 1.0.0-beta.1");
	const mode = z.enum(["review", "send"]).safeParse(values.mode);
	if (!mode.success) throw new Error("--mode is review or send");

	const release = await readRelease(values.version, path.resolve(process.cwd(), RELEASES_CONTENT_DIR));
	const email = await renderReleaseEmail(release, undefined, (await getNextRelease()).version);
	console.log(`release ${release.version}: "${email.subject}"`);

	if (values.out) {
		const dir = path.resolve(process.cwd(), values.out);
		await mkdir(dir, { recursive: true });
		await writeFile(path.join(dir, `${email.name}.html`), email.html, "utf8");
		await writeFile(path.join(dir, `${email.name}.txt`), email.text, "utf8");
		console.log(`rendered to ${dir}`);
	}
	if (values["render-only"] === true) return;

	// Every input is checked before any SES client exists.
	let reviewTo: string[] | null = null;
	if (mode.data === "review") {
		const parsed = reviewRecipientsSchema.safeParse(values["review-to"]);
		if (!parsed.success) throw new Error(firstIssue(parsed.error));
		reviewTo = parsed.data;
	}
	const max = maxRecipientsSchema.safeParse(values["max-recipients"]);
	if (!max.success) throw new Error("--max-recipients must be a whole number from 1 to 10000");
	const env = sesEnv.safeParse(process.env);
	if (!env.success) throw new Error(firstIssue(env.error));
	const github = mode.data === "send" ? githubEnv.safeParse(process.env) : null;
	if (github && !github.success) throw new Error(firstIssue(github.error));

	const ses = createReleaseSes(
		sesClient({
			region: env.data.ALETHIA_SES_REGION,
			accessKeyId: env.data.ALETHIA_SES_ACCESS_KEY_ID,
			secretAccessKey: env.data.ALETHIA_SES_SECRET_ACCESS_KEY,
		}),
	);

	if (reviewTo) {
		const report = await sendToRecipients(
			ses,
			reviewTo,
			{ ...email, subject: `[Review] ${email.subject}` },
			{ configurationSet: env.data.ALETHIA_SES_RELEASES_CONFIG_SET },
		);
		console.log(`review: ${report.sent} sent, ${report.rejected} rejected. The list was not read.`);
		return;
	}

	const recipients = await collectOptedIn(ses, env.data.ALETHIA_SES_CONTACT_LIST, RELEASES_TOPIC, max.data);
	console.log(`send: ${recipients.length} opted-in contact(s), cap ${max.data}`);
	if (recipients.length === 0) {
		console.log("nobody is on the list; nothing was sent and the release was not marked as emailed");
		return;
	}
	if (!github || !github.success) throw new Error("GitHub settings are missing");
	const tag = await claimReleaseTag({
		version: release.version,
		repository: github.data.GITHUB_REPOSITORY,
		sha: github.data.GITHUB_SHA,
		token: github.data.GITHUB_TOKEN,
	});
	console.log(`claimed tag ${tag}; sending`);
	const report = await sendToRecipients(ses, recipients, email, {
		configurationSet: env.data.ALETHIA_SES_RELEASES_CONFIG_SET,
		listManagement: { contactList: env.data.ALETHIA_SES_CONTACT_LIST, topic: RELEASES_TOPIC },
	});
	console.log(`send: ${report.sent} sent, ${report.rejected} rejected by SES`);
}

main().catch((err: unknown) => {
	console.error(`stopped: ${err instanceof Error ? err.message : "unknown error"}`);
	process.exit(1);
});
