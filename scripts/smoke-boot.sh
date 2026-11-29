#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
# SPDX-License-Identifier: AGPL-3.0-only
#
# Boots a built image and fails unless it starts and stays up with every module resolved.
#
# Ported from the monorepo's deploy-console.yml smoke step, which exists because on 2026-08-26 every
# Next app's standalone bundle shipped without part of @swc/helpers: the images crash-looped at boot
# with "Cannot find module", prod served 502 for about 45 minutes, and the deploy reported success
# because nothing between `next build` and Cloudflare asked whether the image could start.
#
# Deliberately narrow: no Postgres, auth or storage, so it proves the image STARTS, not that it
# serves. Three outcomes fail it:
#   - a module-resolution error at any point in the watch;
#   - no output at all before the ceiling (nothing observed must not read as nothing wrong);
#   - output, then the container is not running (it started and died).
#
# Next's standalone server prints its banner BEFORE it requires the app bundle, so the module error
# this exists for arrives AFTER the first line: first output starts a settle window, it never ends
# the watch.
#
# Usage: scripts/smoke-boot.sh <image> [<image>...]
#
# Every image in this repo (admin, marketing, blog) is a Next standalone server with the same
# failure mode, so one probe serves them all. Given several images it probes each in turn and fails
# if any one fails; every image is probed even after a failure, so one red run names all of them.
set -uo pipefail

if [ "$#" -gt 1 ]; then
	rc=0
	for img in "$@"; do
		bash "$0" "$img" || rc=1
	done
	exit "$rc"
fi

IMG="${1:?usage: smoke-boot.sh <image> [<image>...]}"
NAME="smoke-$$"
BOOT_TIMEOUT_S="${SMOKE_BOOT_TIMEOUT_S:-90}"
SETTLE_S="${SMOKE_SETTLE_S:-10}"
MODULE_ERR='Cannot find module|MODULE_NOT_FOUND|ERR_MODULE_NOT_FOUND'

cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

if ! docker run -d --name "$NAME" \
	-e NODE_ENV=production -e PORT=3000 -e HOSTNAME=0.0.0.0 \
	-e ALETHIA_DATABASE_URL=postgres://smoke:smoke@127.0.0.1:5432/smoke \
	-e ALETHIA_STORAGE_ENDPOINT=http://127.0.0.1:8333 \
	-e ALETHIA_STORAGE_ACCESS_KEY_ID=smoke -e ALETHIA_STORAGE_SECRET_ACCESS_KEY=smoke \
	"$IMG" >/dev/null; then
	echo "::error::${IMG}: docker run failed: the container never started, so the image was never probed."
	exit 1
fi

started=$SECONDS
deadline=$((SECONDS + BOOT_TIMEOUT_S))
logs=""
settle_until=""
while [ "$SECONDS" -lt "$deadline" ]; do
	# docker's own failure is not container output: gate on its exit code.
	if ! logs="$(docker logs "$NAME" 2>&1)"; then logs=""; fi
	printf '%s' "$logs" | grep -qE "$MODULE_ERR" && break
	[ "$(docker inspect -f '{{.State.Status}}' "$NAME" 2>/dev/null || echo unknown)" = "exited" ] && break
	if [ -n "$logs" ]; then
		[ -z "$settle_until" ] && settle_until=$((SECONDS + SETTLE_S))
		[ "$SECONDS" -ge "$settle_until" ] && break
	fi
	sleep 1
done
waited=$((SECONDS - started))
status="$(docker inspect -f '{{.State.Status}}' "$NAME" 2>/dev/null || echo unknown)"
state="$(docker inspect -f '{{.State.Status}} (exit {{.State.ExitCode}})' "$NAME" 2>/dev/null || echo 'unknown (exit ?)')"

if printf '%s' "$logs" | grep -qE "$MODULE_ERR"; then
	echo "::error::${IMG}: the image cannot resolve its modules: the standalone bundle is incomplete."
	printf '%s\n' "$logs" | grep -E "$MODULE_ERR|path:" | head -10
	exit 1
fi
if [ -z "$logs" ]; then
	echo "::error::${IMG}: the container produced NO output in ${waited}s (state: ${state}); cannot conclude the image starts."
	exit 1
fi
if [ "$status" != "running" ]; then
	echo "::error::${IMG}: the container produced output but is ${state} after ${waited}s: it started and did not stay up."
	printf '%s\n' "$logs" | tail -20
	exit 1
fi
echo "ok: ${IMG}: the image starts and resolves its modules (watched ${waited}s, state: ${state})"
