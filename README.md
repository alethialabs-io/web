# alethia-web

Private repository for the Alethia web apps that are not the product. Today it holds `apps/admin`,
the internal staff panel; the marketing site and blog may follow.

The product (console, CLI, runner, docs, self-host) stays in the public
[alethialabs-io/alethialabs](https://github.com/alethialabs-io/alethialabs) repository.

## How it relates to the monorepo

- **Shared code comes from npm.** The `@alethialabs/*` packages are published from the monorepo's
  `packages/`. Here they are installed under their workspace names through pnpm aliases
  (`"@repo/ui": "npm:@alethialabs/ui@^0.1.1"`), so every import reads as it did in the monorepo.
  Dependabot opens one grouped PR when a new version is published.
- **The console owns the database.** Admin reads console tables through
  `@repo/platform/console-refs`. A test in the monorepo (`apps/console/tests/db/console-refs-contract.test.ts`)
  holds those refs to the console's real schema, so a console migration that would break admin fails
  there first. Never add a migration here.
- **Patched postgres driver.** `patches/postgres@3.4.9.patch` is the monorepo's patch (three guards
  for a connection whose backend dies mid-use). Keep the two in step; drop it with the monorepo.
- **Security floors.** `pnpm.overrides` carries the monorepo's version floors for vulnerable
  transitive dependencies.

## Develop and check

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm check-types
pnpm build
```

CI runs those, then builds the admin image and boots it (`scripts/smoke-boot.sh`): an image that
cannot start never reaches a deploy. `CI required` is the one required check on `main`.

## History

`apps/admin` was extracted from the monorepo with `git filter-repo`, so its history before the move
is here too. Claude attribution trailers were dropped from those commit messages.
