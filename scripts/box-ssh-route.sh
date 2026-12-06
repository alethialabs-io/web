# SPDX-FileCopyrightText: 2026 Alethia Labs <legal@alethialabs.io>
# SPDX-License-Identifier: AGPL-3.0-only
# shellcheck shell=bash
#
# The ssh route to the production box, sourced by .github/workflows/deploy.yml.
#
#   . scripts/box-ssh-route.sh
#   box_route "$HOST" "$TUNNEL_HOST" "$TOKEN_ID" "$TOKEN_SECRET"
#       sets BOX_TARGET and appends the route's options to the BOX_SSH array
#   bash scripts/box-ssh-route.sh --self-test
#
# The box has NO public inbound port (alethialabs-io/ops infra/cp-hetzner: its Hetzner firewall admits
# nothing). Its sshd is reached through the Cloudflare Tunnel: ssh connects to DEPLOY_SSH_TUNNEL_HOST
# through `cloudflared access ssh`, and Cloudflare Access admits the stream only with the service token
# (DEPLOY_SSH_ACCESS_CLIENT_ID / _SECRET). All three are in the vault this workflow already reads, so
# nothing is added to this repo. The token reaches cloudflared through TUNNEL_SERVICE_TOKEN_ID /
# _SECRET in the environment, never argv. HostKeyAlias=DEPLOY_HOST keeps the host key checked under
# the box's address, as before. This is the same route alethialabs-io/ops scripts/ci/lib-box.sh and
# the public Deploy Console take; the pinned cloudflared below is the same build.
#
# Without the tunnel keys it refuses: a direct connection to DEPLOY_HOST can only time out now.
# Only the route name is printed.

BOX_CLOUDFLARED_VERSION="2026.11.1"
BOX_CLOUDFLARED_SHA256="97bb3b02d23a5980fc9c15a1a270e692da1923f103f920d5b16d4931d5ab55e7" # cloudflared-linux-amd64

# The pinned cloudflared, downloaded once and checked. Prints its path. CLOUDFLARED_BIN overrides it
# (the self-test's stub).
box_cloudflared() {
	if [ -n "${CLOUDFLARED_BIN:-}" ]; then printf '%s\n' "$CLOUDFLARED_BIN"; return 0; fi
	local dir="${RUNNER_TEMP:-$HOME}/cloudflared-${BOX_CLOUDFLARED_VERSION}" bin
	bin="$dir/cloudflared"
	if [ ! -x "$bin" ]; then
		mkdir -p "$dir"
		curl -fsSL --retry 3 -o "$bin.download" \
			"https://github.com/cloudflare/cloudflared/releases/download/${BOX_CLOUDFLARED_VERSION}/cloudflared-linux-amd64" || {
			echo "::error::could not download cloudflared ${BOX_CLOUDFLARED_VERSION}" >&2
			return 1
		}
		if ! printf '%s  %s\n' "$BOX_CLOUDFLARED_SHA256" "$bin.download" | sha256sum -c - >/dev/null 2>&1; then
			rm -f "$bin.download"
			echo "::error::cloudflared ${BOX_CLOUDFLARED_VERSION} does not match its pinned sha256" >&2
			return 1
		fi
		chmod 755 "$bin.download" && mv "$bin.download" "$bin"
	fi
	printf '%s\n' "$bin"
}

# host tunnel-host token-id token-secret
box_route() {
	local host="$1" tunnel="$2" id="$3" secret="$4" bin
	[ -n "$host" ] || { echo "::error::no DEPLOY_HOST in the vault"; return 1; }
	[ -n "$tunnel" ] || { echo "::error::no DEPLOY_SSH_TUNNEL_HOST in the vault: the box has no public ssh port, so there is no route"; return 1; }
	[[ "$tunnel" =~ ^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$ ]] || {
		echo "::error::DEPLOY_SSH_TUNNEL_HOST is not a hostname"
		return 1
	}
	if [ -z "$id" ] || [ -z "$secret" ]; then
		echo "::error::the tunnel route needs DEPLOY_SSH_ACCESS_CLIENT_ID and DEPLOY_SSH_ACCESS_CLIENT_SECRET in the vault"
		return 1
	fi
	bin="$(box_cloudflared)" || return 1
	export TUNNEL_SERVICE_TOKEN_ID="$id" TUNNEL_SERVICE_TOKEN_SECRET="$secret"
	BOX_SSH+=(-o "ProxyCommand=$bin access ssh --hostname %h" -o "HostKeyAlias=$host")
	# shellcheck disable=SC2034 # read by the caller
	BOX_TARGET="$tunnel"
	echo "box ssh route: tunnel"
}

box_self_test() {
	local fails=0 rc out
	# shellcheck disable=SC2016 # expanded by the child bash, on purpose
	local probe='. "$1"; BOX_SSH=(-i key); box_route "$2" "$3" "$4" "$5" || exit $?; printf "TARGET=%s\n" "$BOX_TARGET"; printf "OPT=%s\n" "${BOX_SSH[@]}"; [ -n "${TUNNEL_SERVICE_TOKEN_ID:-}" ] && echo TOKEN-EXPORTED; true'
	check() { # name want-rc must-contain host tunnel id secret
		rc=0
		out="$(CLOUDFLARED_BIN=/stub/cloudflared bash -c "$probe" _ "$SELF" "$4" "$5" "$6" "$7" 2>&1)" || rc=$?
		if [ "$rc" != "$2" ] || { [ -n "$3" ] && ! grep -qF -- "$3" <<<"$out"; }; then
			echo "FAIL: $1 (rc $rc)"
			fails=$((fails + 1))
		else
			echo "ok: $1"
		fi
	}
	check "tunnel host + token -> tunnel target" 0 "TARGET=ssh.example.com" 203.0.113.7 ssh.example.com id s3cr3t
	check "ProxyCommand through cloudflared" 0 "OPT=ProxyCommand=/stub/cloudflared access ssh --hostname %h" 203.0.113.7 ssh.example.com id s3cr3t
	check "the host key is checked under DEPLOY_HOST" 0 "OPT=HostKeyAlias=203.0.113.7" 203.0.113.7 ssh.example.com id s3cr3t
	check "the existing options are kept" 0 "OPT=key" 203.0.113.7 ssh.example.com id s3cr3t
	check "the token is exported" 0 "TOKEN-EXPORTED" 203.0.113.7 ssh.example.com id s3cr3t
	check "no tunnel host refuses" 1 "no public ssh port" 203.0.113.7 "" id s3cr3t
	check "no token refuses" 1 "" 203.0.113.7 ssh.example.com "" ""
	check "an ssh option cannot ride in as the tunnel host" 1 "" 203.0.113.7 "x -oProxyCommand=evil" id s
	if CLOUDFLARED_BIN=/stub/cloudflared bash -c '. "$1"; BOX_SSH=(); box_route 203.0.113.7 ssh.example.com id s3cr3t' _ "$SELF" 2>&1 |
		grep -q -e s3cr3t -e ssh.example.com; then
		echo "FAIL: output carries the token or the hostname"
		fails=$((fails + 1))
	else
		echo "ok: output names only the route"
	fi
	if [ "$fails" -ne 0 ]; then
		echo "box-ssh-route self-test: $fails check(s) failed"
		return 1
	fi
	echo "box-ssh-route self-test: all checks passed"
}

if [ "${BASH_SOURCE[0]}" = "$0" ] && [ "${1:-}" = "--self-test" ]; then
	SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
	box_self_test
fi
