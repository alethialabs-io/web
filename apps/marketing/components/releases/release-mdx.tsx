// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import { disp, mono } from "@repo/brand/site-primitives";

/**
 * The body of a release post. velite compiles each post's MDX to a function-body string; this runs
 * it with React's JSX runtime and renders it with the components below — the same mechanism
 * apps/blog uses for News. The only custom components a post may use are `Changes` and `Change`.
 */

/** A section heading inside a post. */
function H2({ children }: { children?: ReactNode }) {
	return (
		<h2
			className="mt-12 mb-3 text-display-xs text-text-primary first:mt-0"
			style={{ ...disp, fontWeight: 600, letterSpacing: "var(--tracking-display)", lineHeight: 1.2 }}
		>
			{children}
		</h2>
	);
}

/** A paragraph of post prose. */
function P({ children }: { children?: ReactNode }) {
	return <p className="mt-0 mb-5 text-text-secondary">{children}</p>;
}

/** Inline code: a command or a file name. */
function Code({ children }: { children?: ReactNode }) {
	return (
		<code className="text-text-primary" style={{ ...mono, background: "var(--surface-sunken)", padding: "1px 5px" }}>
			{children}
		</code>
	);
}

/** A link in post prose, underlined so it reads as one without colour. */
function A(props: ComponentPropsWithoutRef<"a">) {
	return <a {...props} className="text-text-primary underline underline-offset-4 hover:no-underline" />;
}

/** Bold text in post prose. */
function Strong({ children }: { children?: ReactNode }) {
	return <strong className="font-semibold text-text-primary">{children}</strong>;
}

/** The ruled list of smaller changes in a release ("Also in Early Access 3"). */
function Changes({ children }: { children?: ReactNode }) {
	return (
		<ul className="m-0 list-none p-0" style={{ borderTop: "1px solid var(--border)" }}>
			{children}
		</ul>
	);
}

/** One change: the component it is in, a bold lead and a sentence or two. */
function Change({ area, title, children }: { area: string; title: string; children?: ReactNode }) {
	return (
		<li className="flex flex-wrap gap-x-5 gap-y-1 py-[18px]" style={{ borderBottom: "1px solid var(--border)" }}>
			<span className="w-[92px] pt-1 text-ui-xs text-text-tertiary uppercase" style={{ ...mono, letterSpacing: "0.12em" }}>
				{area}
			</span>
			<div className="min-w-0 flex-[1_1_360px] text-text-secondary [&>p]:m-0 [&>p]:inline">
				<span className="font-semibold text-text-primary">{title}</span> {children}
			</div>
		</li>
	);
}

const components = { h2: H2, p: P, code: Code, a: A, strong: Strong, Changes, Change };

/** The props a compiled MDX module's default export takes. */
interface MdxModuleProps {
	components: typeof components;
}

/** Whether `value` is a function component that renders compiled MDX. */
function isMdxComponent(value: unknown): value is (props: MdxModuleProps) => ReactNode {
	return typeof value === "function";
}

/** Renders one release post's compiled body (`code` from velite). */
export function ReleaseMdx({ code }: { code: string }) {
	const mdxModule: unknown = new Function(code)({ ...runtime });
	const Content = typeof mdxModule === "object" && mdxModule !== null && "default" in mdxModule ? mdxModule.default : undefined;
	if (!isMdxComponent(Content)) return null;
	return <Content components={components} />;
}
