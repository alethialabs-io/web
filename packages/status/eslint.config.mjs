// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// alethialabs-io/web: @repo/eslint-config is not published, so the monorepo's `base` config is
// inlined here. Same rule set (eslint recommended + typescript-eslint recommended), minus the two
// plugins that only make sense inside the monorepo: eslint-plugin-turbo (no turbo here) and
// eslint-plugin-only-warn, which downgraded every error to a warning; `--max-warnings 0` in the lint
// script made those fail anyway, so leaving errors as errors gates exactly the same findings.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

/** @type {import("eslint").Linter.Config[]} */
export default [
	js.configs.recommended,
	...tseslint.configs.recommended,
	{
		ignores: ["dist/**", "coverage/**"],
	},
];
