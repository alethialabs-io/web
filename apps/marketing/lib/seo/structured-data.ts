// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

// What the site says about itself to a machine, as schema.org JSON-LD. Every fact here is one a page
// already states to a person, read from the module that page reads: the company from
// `@repo/legal/entity`, the prices from `@repo/plan-catalog`, whether Pro is on sale from
// `paidAvailability()`. Nothing about ratings, reviews, users or customers belongs here.

import { LEGAL_ENTITY } from "@repo/legal/entity";
import { type PlanId, planMeta, planUnitAmountCents } from "@repo/plan-catalog";
import { COMPANY_PROFILES, FOUNDER_PROFILES, GITHUB_REPO_URL, SITE_URL } from "@/lib/site";

/** A JSON value, as JSON-LD carries it. */
export type JsonLdValue = string | number | boolean | readonly JsonLdValue[] | { readonly [key: string]: JsonLdValue };

/** One JSON-LD object: a node, or a document with its `@context`. */
export type JsonLdObject = { readonly [key: string]: JsonLdValue };

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const SOFTWARE_ID = `${SITE_URL}/#software`;
const FOUNDER_ID = `${SITE_URL}/about#founder`;

/** Wraps nodes in one JSON-LD document. */
function graph(nodes: readonly JsonLdObject[]): JsonLdObject {
	return { "@context": "https://schema.org", "@graph": nodes };
}

/**
 * The company and the site, on every page: who publishes this, its registration, and its accounts.
 * The address is the city only; the full registered office is on the imprint.
 */
export function siteStructuredData(): JsonLdObject {
	return graph([
		{
			"@type": "Organization",
			"@id": ORGANIZATION_ID,
			name: LEGAL_ENTITY.tradingName,
			legalName: LEGAL_ENTITY.legalName,
			url: SITE_URL,
			logo: { "@type": "ImageObject", url: `${SITE_URL}/apple-icon`, width: 180, height: 180 },
			description:
				"Alethia Labs is a software company. It builds and sells one product, Alethia, by subscription, with an open-source core.",
			foundingDate: LEGAL_ENTITY.registeredAt.slice(0, 10),
			founder: {
				"@type": "Person",
				"@id": FOUNDER_ID,
				name: "Borislav Borisov",
				jobTitle: "Founder & CEO",
				url: `${SITE_URL}/about`,
				sameAs: Object.values(FOUNDER_PROFILES),
				worksFor: { "@id": ORGANIZATION_ID },
			},
			address: { "@type": "PostalAddress", addressLocality: "Sofia", addressCountry: "BG" },
			vatID: LEGAL_ENTITY.vatNumber,
			identifier: { "@type": "PropertyValue", propertyID: "EIK", value: LEGAL_ENTITY.registrationNumber },
			contactPoint: {
				"@type": "ContactPoint",
				contactType: "customer support",
				email: LEGAL_ENTITY.supportEmail,
				url: `${SITE_URL}/contact`,
			},
			sameAs: Object.values(COMPANY_PROFILES),
		},
		{
			"@type": "WebSite",
			"@id": WEBSITE_ID,
			name: "Alethia",
			alternateName: LEGAL_ENTITY.tradingName,
			url: SITE_URL,
			publisher: { "@id": ORGANIZATION_ID },
		},
	]);
}

/** A plan's monthly EUR amount from the catalog (minor units there), as a schema.org decimal price. */
function eurPrice(plan: PlanId): string {
	return (planUnitAmountCents(plan, "eur") / 100).toFixed(2);
}

/**
 * The product and its two listed prices. Enterprise is by contract and has no price, so it has no
 * offer. While Pro is not on sale its offer says so and claims no availability.
 */
export function softwareStructuredData({ proOnSale }: { proOnSale: boolean }): JsonLdObject {
	const seller = { "@id": ORGANIZATION_ID };
	const pro = eurPrice("pro");
	return graph([
		{
			"@type": "SoftwareApplication",
			"@id": SOFTWARE_ID,
			name: "Alethia",
			description:
				"Coding agents plan Kubernetes infrastructure in your own cloud account over MCP, the CLI or the console. Only a person can approve an apply, and each apply leaves a signed receipt.",
			url: SITE_URL,
			applicationCategory: "DeveloperApplication",
			operatingSystem: "Web, macOS, Linux, Windows",
			screenshot: `${SITE_URL}/mkt-assets/home/product/approval.webp`,
			softwareHelp: { "@type": "CreativeWork", url: `${SITE_URL}/docs` },
			publisher: seller,
			offers: [
				{
					"@type": "Offer",
					name: planMeta("community").name,
					price: "0",
					priceCurrency: "EUR",
					url: `${SITE_URL}/pricing`,
					availability: "https://schema.org/InStock",
					seller,
				},
				{
					"@type": "Offer",
					name: planMeta("pro").name,
					description: proOnSale ? "Per seat, per month." : "Per seat, per month. Not on sale yet.",
					price: pro,
					priceCurrency: "EUR",
					priceSpecification: {
						"@type": "UnitPriceSpecification",
						price: pro,
						priceCurrency: "EUR",
						unitText: "seat per month",
						valueAddedTaxIncluded: false,
					},
					url: `${SITE_URL}/pricing`,
					seller,
					...(proOnSale ? { availability: "https://schema.org/InStock" } : {}),
				},
			],
		},
		{
			"@type": "SoftwareSourceCode",
			name: "Alethia open-source core",
			codeRepository: GITHUB_REPO_URL,
			license: "https://www.gnu.org/licenses/agpl-3.0.html",
			targetProduct: { "@id": SOFTWARE_ID },
			author: seller,
		},
	]);
}

/** A page's place in the site, from the top down. `path` is absolute from the root. */
export function breadcrumbStructuredData(trail: readonly { name: string; path: string }[]): JsonLdObject {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: trail.map(({ name, path }, i) => ({
			"@type": "ListItem",
			position: i + 1,
			name,
			item: `${SITE_URL}${path === "/" ? "" : path}`,
		})),
	};
}

/** The questions and answers a page shows, word for word. */
export function faqStructuredData(items: readonly { q: string; a: string }[]): JsonLdObject {
	return {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		mainEntity: items.map(({ q, a }) => ({
			"@type": "Question",
			name: q,
			acceptedAnswer: { "@type": "Answer", text: a },
		})),
	};
}

/** JSON-LD as inline script text. `<` is escaped so no value can close the script element. */
export function serializeJsonLd(data: JsonLdObject): string {
	return JSON.stringify(data).replace(/</g, "\\u003c");
}
