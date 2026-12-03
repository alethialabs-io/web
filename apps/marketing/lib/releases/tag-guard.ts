// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// The once-only guard for a release email. Before the FIRST message of a `send` run, the workflow
// creates the git ref `refs/tags/release-email/<version>` in this repository through the GitHub API.
// Creating a ref is atomic: two runs racing for the same release cannot both succeed, and GitHub
// answers 422 for a ref that already exists, which refuses the run. The tag is claimed before sending,
// not after, so a run that stops half-way also blocks a re-run: a person decides, by deleting the tag
// on purpose, whether the rest of the list gets it.

import { releaseEmailTag } from "./release-email";

/** The release was emailed (or a send was started) before; nothing was sent. */
export class AlreadyEmailedError extends Error {
	/** Names the tag that says so. */
	constructor(tag: string) {
		super(`tag ${tag} already exists: this release was emailed (or a send was started) before. Nothing was sent.`);
		this.name = "AlreadyEmailedError";
	}
}

/** What claiming the tag needs: the repository, the commit to point it at, and the run's token. */
export interface TagClaim {
	/** The release's SemVer version, `1.0.0-beta.1`. */
	version: string;
	/** `owner/repo`, from GITHUB_REPOSITORY. */
	repository: string;
	/** The commit the tag points at, from GITHUB_SHA. */
	sha: string;
	/** The workflow's GITHUB_TOKEN (contents: write). Sent only in the Authorization header. */
	token: string;
}

/**
 * Creates `refs/tags/release-email/<version>`. Resolves when this run created it; throws
 * {@link AlreadyEmailedError} on a 422 (it exists), and an Error on any other answer.
 */
export async function claimReleaseTag(claim: TagClaim, fetchImpl: typeof fetch = fetch): Promise<string> {
	if (!/^[\w.-]+\/[\w.-]+$/.test(claim.repository)) throw new Error("GITHUB_REPOSITORY is not owner/repo");
	if (!/^[0-9a-f]{40}$/.test(claim.sha)) throw new Error("GITHUB_SHA is not a full commit sha");
	const tag = releaseEmailTag(claim.version);
	const res = await fetchImpl(`https://api.github.com/repos/${claim.repository}/git/refs`, {
		method: "POST",
		headers: {
			accept: "application/vnd.github+json",
			authorization: `Bearer ${claim.token}`,
			"content-type": "application/json",
			"x-github-api-version": "2022-11-28",
		},
		body: JSON.stringify({ ref: `refs/tags/${tag}`, sha: claim.sha }),
	});
	if (res.status === 201) return tag;
	if (res.status === 422) throw new AlreadyEmailedError(tag);
	throw new Error(`GitHub answered ${res.status} when creating tag ${tag}; nothing was sent`);
}
