// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// What a crawler reads: the JSON-LD, the canonical paths, the sitemap, and that no page describes the
// company as anything but the maker of one software product.

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { LEGAL_ENTITY } from "@repo/legal/entity";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { MESSAGES } from "@/i18n/messages";
import {
	breadcrumbStructuredData,
	faqStructuredData,
	serializeJsonLd,
	siteStructuredData,
	softwareStructuredData,
} from "@/lib/seo/structured-data";
import { sitemapEntries } from "@/lib/seo/sitemap-entries";
import { canonicalPath, MARKETING_SITEMAP_PATHS, SITE_URL } from "@/lib/site";

const ROOT = path.resolve(import.meta.dirname, "..");
const url = z.string().url().startsWith("https://");
const offer = z.strictObject({
	"@type": z.literal("Offer"),
	name: z.string(),
	description: z.string().optional(),
	price: z.string().regex(/^\d+(\.\d{2})?$/),
	priceCurrency: z.literal("EUR"),
	priceSpecification: z.object({ "@type": z.literal("UnitPriceSpecification"), price: z.string() }).optional(),
	url,
	seller: z.object({ "@id": url }),
	availability: z.literal("https://schema.org/InStock").optional(),
});
const software = z.object({
	"@type": z.literal("SoftwareApplication"),
	applicationCategory: z.literal("DeveloperApplication"),
	operatingSystem: z.string().min(1),
	screenshot: url,
	offers: z.array(offer),
});

/** The parsed SoftwareApplication node for one sale state. */
function softwareNode(proOnSale: boolean) {
	const data = softwareStructuredData({ proOnSale });
	return z.object({ "@graph": z.tuple([software, z.object({ "@type": z.literal("SoftwareSourceCode"), license: url })]) }).parse(data)["@graph"][0];
}

describe("structured data", () => {
	it("describes the registered company and the site", () => {
		const [organization, website] = z.object({ "@graph": z.array(z.looseObject({})) }).parse(siteStructuredData())["@graph"];
		expect(organization).toMatchObject({
			"@type": "Organization",
			legalName: "ALETHIA LABS",
			vatID: "BG208913663",
			foundingDate: "2026-08-11",
			address: { addressLocality: "Sofia", addressCountry: "BG" },
			founder: { "@type": "Person", name: "Borislav Borisov" },
		});
		expect(LEGAL_ENTITY.registeredAddress).toContain("Sofia, Bulgaria");
		expect(website).toMatchObject({ "@type": "WebSite", publisher: { "@id": organization?.["@id"] } });
	});

	it("lists the catalog's prices: Hobby free, Pro EUR 18", () => {
		expect(softwareNode(true).offers.map((o) => [o.name, o.price])).toEqual([
			["Hobby", "0"],
			["Pro", "18.00"],
		]);
	});

	it("claims Pro is available only while it is on sale", () => {
		expect(softwareNode(true).offers[1]?.availability).toBe("https://schema.org/InStock");
		const closed = softwareNode(false).offers[1];
		expect(closed?.availability).toBeUndefined();
		expect(closed?.description).toContain("Not on sale yet");
	});

	it("claims no ratings, reviews or user counts", () => {
		const all = serializeJsonLd(siteStructuredData()) + serializeJsonLd(softwareStructuredData({ proOnSale: true }));
		expect(all).not.toMatch(/"(aggregateRating|review|interactionStatistic|numberOfEmployees)"/);
	});

	it("numbers a breadcrumb trail from 1, with absolute URLs", () => {
		expect(breadcrumbStructuredData([{ name: "Alethia", path: "/" }, { name: "Releases", path: "/releases" }])).toMatchObject({
			"@type": "BreadcrumbList",
			itemListElement: [
				{ position: 1, item: SITE_URL },
				{ position: 2, item: `${SITE_URL}/releases` },
			],
		});
	});

	it("cannot close its script element from inside a value", () => {
		const text = serializeJsonLd(faqStructuredData([{ q: "</script><b>", a: "x" }]));
		expect(text).not.toContain("<");
		expect(JSON.parse(text)).toMatchObject({ "@type": "FAQPage", mainEntity: [{ name: "</script><b>" }] });
	});

	it("points at a screenshot this app serves", () => {
		expect(existsSync(path.join(ROOT, "public", new URL(softwareNode(true).screenshot).pathname))).toBe(true);
	});
});

/** The static routes under app/ that have a page. */
function pageRoutes(): string[] {
	return readdirSync(path.join(ROOT, "app"), { recursive: true, encoding: "utf8" })
		.filter((file) => path.basename(file) === "page.tsx" && !file.includes("["))
		.map((file) => `/${path.dirname(file)}`.replace("/.", "/"));
}

describe("sitemap and canonical URLs", () => {
	it("lists every page except the aliases, redirects and confirmation pages", () => {
		const unlisted = ["/home", "/contact/enterprise", "/contact/sales/confirm", "/releases/confirm"];
		expect(pageRoutes().filter((route) => !unlisted.includes(route)).sort()).toEqual([...MARKETING_SITEMAP_PATHS].sort());
	});

	it("dates a release by its own date and a legal document by its effective date", () => {
		const builtAt = new Date("2027-01-01T00:00:00Z");
		const entries = sitemapEntries([{ permalink: "/releases/9", date: "2026-12-05" }], builtAt);
		const day = (at: string) => entries.find((e) => e.path === at)?.lastModified.toISOString().slice(0, 10);
		expect(day("/releases/9")).toBe("2026-12-05");
		expect(day("/releases")).toBe("2026-12-05");
		expect(day("/cookies")).toBe("2026-08-12");
		expect(day("/pricing")).toBe("2027-01-01");
	});

	it("gives a canonical path to known pages only", () => {
		expect(canonicalPath("/pricing")).toBe("/pricing");
		expect(canonicalPath("/services")).toBeUndefined();
		expect(canonicalPath("/no-such-page")).toBeUndefined();
		expect(canonicalPath(null)).toBeUndefined();
	});
});

describe("the site describes one software product", () => {
	it.each(["en", "bg"] as const)("no %s copy reads as services work or names another company", (locale) => {
		expect(JSON.stringify(MESSAGES[locale])).not.toMatch(
			/consult|agency|bespoke|custom development|for hire|outsourc|our clients|we help|dev shop|professional services|TOVR|консулт|агенция|студио|нашите клиенти|услуги/i,
		);
	});
});
