# AGENTS.md

## Commands

- `bun run src/index.ts` / `bun-releaser` — release CLI (default bump: `patch`)
- `bun run src/index.ts minor` — bump minor (also `major`, `pre*`)
- `bun run src/index.ts --yes` — bump, changelog, build+publish without prompts, commit, push+tags
- `bun run src/index.ts --skip-build` — skip the build prompt/step
- `bun run src/index.ts --skip-publish` — skip the publish prompt/step
- `bun run build` — bundle CLI to `dist/index.js`
- `bun run verify` — fmt + lint + typecheck
- `bun typecheck` — TypeScript check

## Layout

- `src/index.ts` — CLI entry (`bin`: `bun-releaser`)
- `Changelog.md` — generated release notes; also used as `git commit -F` message
- `package.json` — version bumped via `bun pm version`

## Conventions

- Default bump is `patch`
- Version bump uses `bun pm version <bump> --no-git-tag-version`, then commits with `Changelog.md` and creates `v*` tag after commit
- Changelog via `conventional-changelog` + `conventionalcommits` preset into `Changelog.md`

## Gotchas

- Needs a clean-enough git tree and push access; `git push` / `git push --tags` run at the end
- `bun pm version` alone would commit+tag early — this CLI intentionally disables that so the release commit message is the changelog
- Build is interactive (`prompt`, default yes) unless `--yes` or `--skip-build`
- Publish is interactive (`prompt`, default no) unless `--yes` or `--skip-publish`; runs `bun publish --access public`
- `package.json` is currently `"private": true`, which blocks npm publish until flipped

## Current work

- Release CLI: bump → changelog → optional build → commit → tag → push → optional publish

## Learned preferences

- Prefer Bun-native APIs (`spawn`, `prompt`) over Node shims when possible

## Learned workspace facts

- Package: `@involvex/bun-releaser`
- Changelog filename is `Changelog.md` (capital C), not `CHANGELOG.md`
