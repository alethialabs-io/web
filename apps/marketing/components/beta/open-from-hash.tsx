// SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
// SPDX-License-Identifier: AGPL-3.0-only

"use client";

import { useEffect } from "react";

/**
 * Opens the disclosure a link points at. /releases links each goal to `/beta#b7`, and the overview
 * table links each cell to `#b2-aws`; both are closed `<details>` elements, which a browser scrolls
 * to but does not always open. This opens the target and every `<details>` around it, then brings it
 * into view, on load and whenever the hash changes. Without JavaScript the page still works: every
 * goal can be opened by hand.
 */
export function OpenFromHash() {
	useEffect(() => {
		/** Open the element the current hash names, and its ancestors. */
		const open = () => {
			const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
			if (id === "") return;
			const target = document.getElementById(id);
			if (target === null) return;
			for (let node: HTMLElement | null = target; node !== null; node = node.parentElement) {
				if (node instanceof HTMLDetailsElement) node.open = true;
			}
			target.scrollIntoView({ block: "start" });
		};
		open();
		window.addEventListener("hashchange", open);
		return () => window.removeEventListener("hashchange", open);
	}, []);
	return null;
}
