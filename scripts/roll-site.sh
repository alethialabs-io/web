#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
# SPDX-License-Identifier: AGPL-3.0-only
#
# Rolls the public site, the `marketing` and `blog` services, on the production box to one image tag,
# and puts the box back exactly as it was if the new images do not come up and serve.
#
# It runs ON THE BOX, never on a runner: .github/workflows/deploy.yml pipes it over ssh,
#
#   ssh root@<box> "bash -s -- <tag>" < scripts/roll-site.sh
#
# where <tag> is a full commit sha of this repo that ghcr.io/alethialabs-io/{marketing,blog} both carry.
#
# THE CONTRACT WITH THE CONSOLE DEPLOY. alethialabs-io/alethialabs scripts/ci/deploy-console-assemble-env.sh
# reads /opt/alethia/marketing.image.env and blog.image.env when they exist: each holds exactly one
# line, ALETHIA_MARKETING_IMAGE_TAG=<sha> / ALETHIA_BLOG_IMAGE_TAG=<sha>. When a file is ABSENT the
# console deploy runs its own image for that service. This script is the only writer of both files,
# and a malformed file refuses every later console deploy, so it writes them in exactly that shape.
#
# THE ORDER, and why:
#   1. pull the new images with the tag given in the ENVIRONMENT only (compose prefers it to .env).
#      A tag the registry does not hold fails here, before anything on the box has changed;
#   2. remember each service's previous state: its .env tag and whether its .image.env file existed;
#   3. write the files and .env, and recreate only marketing and blog (`--no-deps`);
#   4. check each is steadily running from exactly the new image, three times over 30s, because a
#      container that crash-loops reads "running" between restarts;
#   5. check the public routes through the edge: https://alethialabs.io/ serves 200 with this build id,
#      /news serves 200, /news/feed.xml serves 200 as RSS.
# A failure in 3, 4 or 5 restores step 2's state, including deleting a file that did not exist, so
# a failed roll never leaves the console deploy pinned to an image that did not work. Then it exits 1.
set -euo pipefail

TAG="${1:?usage: roll-site.sh <full commit sha>}"
[[ "$TAG" =~ ^[0-9a-f]{40}$ ]] || { echo "roll-site: '$TAG' is not a full commit sha" >&2; exit 1; }
SITE="${SITE_URL:-https://alethialabs.io}"

# ALETHIA_DIR and SITE_URL exist for a self-test with stub docker/curl; deploy.yml sets neither.
cd "${ALETHIA_DIR:-/opt/alethia}"
cf="-f docker-compose.yml -f deploy/prod/docker-compose.prod.yml -f deploy/prod/docker-compose.tunnel.yml --profile marketing"
SERVICES="marketing blog"

# The .env key a service's tag lives under: marketing -> ALETHIA_MARKETING_IMAGE_TAG.
key() { printf 'ALETHIA_%s_IMAGE_TAG' "$(printf '%s' "$1" | tr '[:lower:]' '[:upper:]')"; }

# Replaces (or removes, with an empty <value>) one key's line in .env, leaving every other line alone.
set_env_line() {
  local k="$1" v="$2"
  grep -v "^${k}=" .env > .env.site-tag || true
  [ -z "$v" ] || printf '%s=%s\n' "$k" "$v" >> .env.site-tag
  mv -f .env.site-tag .env
}

# Records <tag> for later console deploys and applies it to .env now.
apply() {
  local s="$1" t="$2" k
  k="$(key "$s")"
  printf '%s=%s\n' "$k" "$t" > "$s.image.env"
  set_env_line "$k" "$t"
}

# The box must already run the console deploy that knows these keys (alethialabs-io/alethialabs#8160).
# Before it, compose names both services by ALETHIA_IMAGE_TAG and ignores the keys written below, and
# the next console deploy ignores the tag files: refuse rather than roll something that cannot stick.
for k in ALETHIA_MARKETING_IMAGE_TAG ALETHIA_BLOG_IMAGE_TAG; do
  grep -q "\${$k:" deploy/prod/docker-compose.prod.yml || {
    echo "roll-site: deploy/prod/docker-compose.prod.yml on the box does not read $k yet; deploy alethialabs-io/alethialabs#8160 first" >&2
    exit 1
  }
done

echo "pulling marketing and blog at $TAG"
ALETHIA_MARKETING_IMAGE_TAG="$TAG" ALETHIA_BLOG_IMAGE_TAG="$TAG" docker compose $cf pull marketing blog

declare -A PREV_TAG PREV_FILE
for s in $SERVICES; do
  PREV_TAG[$s]="$(grep -m1 "^$(key "$s")=" .env | cut -d= -f2- || true)"
  if [ -f "$s.image.env" ]; then PREV_FILE[$s]="$(cat "$s.image.env")"; else PREV_FILE[$s]=""; fi
  echo "$s: ${PREV_TAG[$s]:-unset} -> $TAG (previous tag file: $([ -n "${PREV_FILE[$s]}" ] && echo present || echo absent))"
done

# Puts every service back to the state recorded above and recreates it from that image.
restore() {
  echo "::error::rolling marketing and blog back to their previous images"
  for s in $SERVICES; do
    if [ -n "${PREV_FILE[$s]}" ]; then printf '%s\n' "${PREV_FILE[$s]}" > "$s.image.env"; else rm -f "$s.image.env"; fi
    set_env_line "$(key "$s")" "${PREV_TAG[$s]}"
    echo "  $s -> ${PREV_TAG[$s]:-unset} (tag file $([ -n "${PREV_FILE[$s]}" ] && echo restored || echo removed))"
  done
  docker compose $cf up -d --no-deps marketing blog || echo "::error::the rollback's own recreate failed; check the box"
}

# Every check below that fails calls this, so the box is never left on a half-working roll.
fail() {
  echo "::error::$1"
  restore
  exit 1
}

for s in $SERVICES; do apply "$s" "$TAG"; done
docker compose $cf up -d --no-deps marketing blog || fail "compose could not recreate marketing and blog at $TAG"

# Steady and from the right image. RestartCount must stay 0: a crash-looping container reads
# "running" between restarts, which is why this is checked three times.
for i in 1 2 3; do
  sleep 10
  for s in $SERVICES; do
    id="$(docker compose $cf ps -q "$s" || true)"
    [ -n "$id" ] || fail "$s has no container after the roll"
    state="$(docker inspect -f '{{.State.Status}} {{.RestartCount}} {{.Config.Image}}' "$id" || true)"
    echo "check $i: $s $state"
    case "$state" in
      "running 0 ghcr.io/alethialabs-io/$s:$TAG") ;;
      *) fail "$s is not steadily running from ghcr.io/alethialabs-io/$s:$TAG ($state)" ;;
    esac
  done
done

# THROUGH THE EDGE. A running container is not a serving site: this is the path a visitor takes,
# edge -> cloudflared -> caddy -> marketing/blog. Polled, because a fresh Next server takes a few
# seconds to accept connections; ten attempts over ~100s is far longer than a healthy start.
#
# `/` must also carry THIS build: marketing's runner stage sets NEXT_PUBLIC_APP_VERSION to the
# VERSION build arg (this repo's sha), and the page serialises it into window.__ENV. A 200 from the
# previous build would otherwise pass. The blog sets no build id, so its routes are checked for
# status and, for the feed, for being RSS rather than an HTML error page with a 200.
served=0
for attempt in $(seq 1 10); do
  root="$(curl -sS -o /tmp/roll-site-root.html -w '%{http_code}' --max-time 15 "$SITE/" || echo 000)"
  build="$(grep -oE 'NEXT_PUBLIC_APP_VERSION[\\"]*:[\\"]*[0-9a-f]{40}' /tmp/roll-site-root.html 2>/dev/null | head -n1 | grep -oE '[0-9a-f]{40}$' || true)"
  news="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "$SITE/news" || echo 000)"
  feed="$(curl -sS -o /dev/null -w '%{http_code} %{content_type}' --max-time 15 "$SITE/news/feed.xml" || echo 000)"
  echo "attempt $attempt/10: / $root (build ${build:-none}), /news $news, /news/feed.xml $feed"
  if [ "$root" = 200 ] && [ "$build" = "$TAG" ] && [ "$news" = 200 ] && [[ "$feed" == "200 application/rss+xml"* ]]; then
    served=1
    break
  fi
  sleep 10
done
rm -f /tmp/roll-site-root.html
[ "$served" = 1 ] || fail "the public site did not serve build $TAG on /, /news and /news/feed.xml"
echo "marketing and blog are serving $TAG"
