#!/usr/bin/env bash
# Register this Mac as a self-hosted GitHub Actions runner for the iOS workflow.
# Run it on the Mac, as the user who is signed in to Xcode. Needs gh (logged in
# with admin rights on the repo) and Xcode. Safe to re-run.
#
# usage: scripts/setup-macos-runner.sh            install and start
#        scripts/setup-macos-runner.sh remove     stop and unregister
set -euo pipefail

REPO=${REPO:-tessellatepos/mobile-app}
DIR=${RUNNER_DIR:-$HOME/actions-runner/mobile-app}
NAME=${RUNNER_NAME:-$(scutil --get LocalHostName)}

[ "$(uname)" = Darwin ] || { echo "Run this on the Mac." >&2; exit 1; }
command -v gh >/dev/null || { echo "Install gh first: brew install gh" >&2; exit 1; }
xcodebuild -version >/dev/null || { echo "Install Xcode and run: sudo xcode-select -s /Applications/Xcode.app" >&2; exit 1; }

if [ "${1:-}" = remove ]; then
    cd "$DIR"
    ./svc.sh stop || true
    ./svc.sh uninstall || true
    ./config.sh remove --token "$(gh api -X POST "repos/$REPO/actions/runners/remove-token" --jq .token)"
    exit 0
fi

mkdir -p "$DIR" && cd "$DIR"

if [ ! -x ./config.sh ]; then
    case $(uname -m) in arm64) arch=osx-arm64 ;; *) arch=osx-x64 ;; esac
    release=$(gh api repos/actions/runner/releases/latest)
    version=$(jq -r .tag_name <<<"$release" | sed 's/^v//')
    sha=$(jq -r .body <<<"$release" | sed -n "s/.*<!-- BEGIN SHA $arch -->\([0-9a-f]*\)<!-- END SHA $arch -->.*/\1/p")
    tarball="actions-runner-$arch-$version.tar.gz"
    curl -fsSLo "$tarball" "https://github.com/actions/runner/releases/download/v$version/$tarball"
    [ -n "$sha" ] && echo "$sha  $tarball" | shasum -a 256 -c -
    tar xzf "$tarball" && rm "$tarball"
fi

if [ ! -f .runner ]; then
    ./config.sh --unattended --replace --url "https://github.com/$REPO" --name "$NAME" --labels ios \
        --token "$(gh api -X POST "repos/$REPO/actions/runners/registration-token" --jq .token)"
fi

# A LaunchAgent runs as you, so jobs can use your login keychain and Xcode
# account for signing. It only picks up jobs while you're logged in and awake.
./svc.sh install 2>/dev/null || true
./svc.sh start
./svc.sh status
