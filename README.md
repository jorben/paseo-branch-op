# paseo-branch-op

A [Paseo](https://paseo.sh) plugin that shows the current branch of the selected project on the New workspace screen, and lets you switch, pull or fetch it before you create a workspace.

- **Branch status**: the badge shows the branch name, with a small accent dot on the icon when upstream has commits to pull. The list shows the upstream, commits behind and ahead, and uncommitted changes.
- **Switch branch**: pick a local branch, or a remote one to create a local tracking branch (`git switch` / `git switch --track`). Up to 20 of each, newest first.
- **Pull**: `git pull --ff-only` in the project directory.
- **Fetch**: `git fetch --prune`, then recount behind/ahead.

See [OVERVIEW.md](OVERVIEW.md) for behavior and limits.

## Install

Requires Paseo 0.19.1+ with plugins enabled (Settings > Plugins), and `git` on the daemon's PATH.

```bash
paseo plugin install github:jorben/paseo-branch-op --ref main
```

## Develop

```bash
git clone git@github.com:jorben/paseo-branch-op.git
cd paseo-branch-op
npm install
npm run typecheck
paseo plugin install "$PWD"
# after each change
paseo plugin reload paseo-branch-op
```

| Path | Runtime |
| --- | --- |
| `index.client.tsx`, `client/` | Paseo app: the New workspace field |
| `index.server.ts`, `server/` | Daemon: resolves the project directory and runs git |
| `shared/` | RPC contracts |
