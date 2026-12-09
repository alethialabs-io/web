// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import { NextResponse, type NextRequest } from "next/server";
import { PATH_HEADER } from "@/lib/path-header";

// Better Auth's default session cookie (no custom cookiePrefix in the console
// config). Prefixed with `__Secure-` once served over HTTPS.
const SESSION_COOKIE = "better-auth.session_token";
const SESSION_COOKIE_SECURE = "__Secure-better-auth.session_token";

/**
 * Marketing owns the bare root `/`, but an authenticated visitor should land in
 * the console (parity with the old console home, which redirected logged-in users
 * to their active org). When a Better Auth session cookie is present on `/`, hand
 * off to the console-owned `/dashboard`, which resolves the active org and
 * redirects to `/{org}`. `/home` is the inverse alias: session-bearing visitors
 * see the marketing homepage there, while anonymous visitors return to `/`.
 *
 * Every other page request passes through with its pathname in `PATH_HEADER` (replacing any value
 * the client sent), which the request config reads to decide the page's language.
 */
export function proxy(req: NextRequest) {
	const hasSession =
		req.cookies.has(SESSION_COOKIE) || req.cookies.has(SESSION_COOKIE_SECURE);
	if (req.nextUrl.pathname === "/" && hasSession) {
		return NextResponse.redirect(new URL("/dashboard", req.url));
	}
	if (req.nextUrl.pathname === "/home" && !hasSession) {
		return NextResponse.redirect(new URL("/", req.url));
	}
	const forwarded = new Headers(req.headers);
	forwarded.set(PATH_HEADER, req.nextUrl.pathname);
	return NextResponse.next({ request: { headers: forwarded } });
}

export const config = {
	// Every page; not static assets, the image optimizer or files with an extension.
	matcher: ["/((?!_next/static|_next/image|.*\\.[a-z0-9]+$).*)"],
};
