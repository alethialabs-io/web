// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The request header `proxy.ts` sets to the request's pathname, so the request config
 * (`i18n/request.ts`) can tell which route it is answering — `next/headers` says nothing about
 * the route. The proxy REPLACES any inbound value, so a client cannot choose it.
 */
export const PATH_HEADER = "x-marketing-path";
