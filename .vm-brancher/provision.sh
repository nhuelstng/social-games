#!/usr/bin/env bash
# Runs as root inside the base VM (Lima "system" provisioning) every time the
# base is built or updated. Keep it idempotent: it re-runs on every boot.
# Guard every download so it runs only when its work is missing: a branch VM
# under the egress backstop boots with no network, and an unguarded one hangs
# its start. `vm-brancher doctor` lists any that are not; mark one that must
# run every boot with `# vmb:allow-network`.
set -euo pipefail

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi

usermod -aG docker "{{.User}}" || true

systemctl enable --now docker

# The egress lockdown (nftables) needs nft in the guest; Ubuntu cloud images
# ship it, guard anyway.
command -v nft >/dev/null 2>&1 || apt-get install -y nftables

# Claude Code CLI, installed as the login user (not root: the installer puts a
# versioned binary under the invoking user's home). Piped to bash, not sh.
# Auth comes from the claude-auth skill at runtime — no token is baked in.
login_home="$(getent passwd '{{.User}}' | cut -d: -f6)"
if [ ! -e "$login_home/.local/bin/claude" ]; then
  sudo -u '{{.User}}' -H bash -lc 'curl -fsSL https://claude.ai/install.sh | bash'
fi
ln -sfn "$login_home/.local/bin/claude" /usr/local/bin/claude

# pi and agy are installed by their guest plugins (pi, antigravity), not here.
# Toolchains (Node for Vite) are written into the generated block below by
# `deps.scan` from the repo's manifests once they exist.
