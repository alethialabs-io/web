// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

import Image from "next/image";
import { useTranslations } from "next-intl";
import { disp, Wrap } from "@repo/brand/site-primitives";

/** One screen of the console: its file under /mkt-assets/home/product and its pixel size. */
interface Shot {
	key: "approval" | "applied" | "receipt";
	width: number;
	height: number;
}

const LEAD: Shot = { key: "approval", width: 1405, height: 686 };
const DETAILS: Shot[] = [
	{ key: "applied", width: 702, height: 526 },
	{ key: "receipt", width: 627, height: 632 },
];

/**
 * One captured screen with its caption. `unoptimized`, because the image optimiser's endpoint
 * (/_next/image) is not one of the paths the edge routes to this app; the files are already WebP at
 * the size they are shown. Only the first screen, near the top of the page, is preloaded.
 */
function Screen({ shot: { key, width, height }, preload = false }: { shot: Shot; preload?: boolean }) {
	const t = useTranslations("home.product");
	return (
		<figure className="m-0 min-w-0">
			<Image
				src={`/mkt-assets/home/product/${key}.webp`}
				alt={t(`${key}.alt`)}
				width={width}
				height={height}
				unoptimized
				preload={preload}
				className="h-auto w-full"
				style={{ border: "1px solid var(--border)", maxWidth: width }}
			/>
			<figcaption className="mt-3 text-ui-md text-text-secondary">{t(`${key}.caption`)}</figcaption>
		</figure>
	);
}

/**
 * The product itself: three screens captured from a running console filled with demo data, cropped
 * and otherwise unedited. The section says the data is demo data, so no name in it reads as a
 * customer. Replace a file only with another real capture.
 */
export function ProductShots() {
	const t = useTranslations("home.product");
	return (
		<section aria-labelledby="home-product" className="pb-16 max-[640px]:pb-10">
			<Wrap>
				<div className="mb-5 flex flex-wrap items-baseline justify-between gap-3 pt-3.5" style={{ borderTop: "1px solid var(--border)" }}>
					<h2 id="home-product" className="text-ui-lg" style={{ ...disp, fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
						{t("heading")}
					</h2>
					<p className="m-0 text-ui-md text-text-tertiary">{t("note")}</p>
				</div>
				<Screen shot={LEAD} preload />
				<div className="mt-8 grid grid-cols-1 items-start gap-8 md:grid-cols-2">
					{DETAILS.map((shot) => (
						<Screen key={shot.key} shot={shot} />
					))}
				</div>
			</Wrap>
		</section>
	);
}
