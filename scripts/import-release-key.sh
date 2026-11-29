#!/usr/bin/env bash
# Imports the release signing key for .github/workflows/release.yml and makes git sign every commit
# with it, so semantic-release's commit-back to main is signed. Fails closed: a missing secret or
# variable, a key whose fingerprint differs from RELEASE_GPG_FINGERPRINT, a key without a UID for
# RELEASE_COMMITTER_EMAIL, or a signature that does not verify stops the job before semantic-release
# can write anything to GitHub. It never prints the key or the email.
#
# Inputs (environment `release`): RELEASE_GPG_KEY (secret, ASCII-armored, no passphrase),
# RELEASE_GPG_FINGERPRINT and RELEASE_COMMITTER_EMAIL (variables). See CONTRIBUTING > Repository Governance.
set -euo pipefail

fail() {
  echo "::error::$1"
  exit 1
}

for name in RELEASE_GPG_KEY RELEASE_GPG_FINGERPRINT RELEASE_COMMITTER_EMAIL; do
  [ -n "${!name:-}" ] || fail "$name is not set in the release environment; refusing to release unsigned"
done

want=$(printf '%s' "$RELEASE_GPG_FINGERPRINT" | tr -d '[:space:]' | tr '[:lower:]' '[:upper:]')
[[ "$want" =~ ^[0-9A-F]{40}$ ]] || fail "RELEASE_GPG_FINGERPRINT is not a 40-character fingerprint"

printf '%s\n' "$RELEASE_GPG_KEY" | gpg --batch --quiet --import 2>/dev/null ||
  fail "RELEASE_GPG_KEY could not be imported"

gpg --batch --with-colons --list-secret-keys | awk -F: '$1 == "fpr" { print $10 }' | grep -qx "$want" ||
  fail "No imported secret key has the fingerprint in RELEASE_GPG_FINGERPRINT"

gpg --batch --with-colons --list-secret-keys "$want" | awk -F: '$1 == "uid" { print $10 }' |
  grep -qiF "<$RELEASE_COMMITTER_EMAIL>" ||
  fail "The release key has no UID for RELEASE_COMMITTER_EMAIL, so GitHub could not verify its commits"

git config --global user.signingkey "$want"
git config --global commit.gpgsign true

# Probe: sign a throwaway commit as the release committer and require a good signature from this key.
probe=$(mktemp -d)
trap 'rm -rf "$probe"' EXIT
git -C "$probe" init --quiet
git -C "$probe" -c user.name=semantic-release-bot -c user.email="$RELEASE_COMMITTER_EMAIL" \
  commit --quiet --allow-empty -m "release signing probe"
git -C "$probe" verify-commit --raw HEAD 2>&1 | grep -qE "VALIDSIG .*$want" ||
  fail "A test commit signed with the release key did not verify"

echo "Release signing key imported; commits will be signed."
