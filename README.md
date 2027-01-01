# D&D Companion

D&D rules, Fantasy Grounds xml visualizer. A static-first Starlight docs site plus a Fantasy Grounds character viewer for a homebrew D&D 5e campaign.

[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)](https://astro.build)
[![Starlight](https://img.shields.io/badge/Starlight-0.43-A855F7?logo=astro&logoColor=white)](https://starlight.astro.build)
[![Alpine.js](https://img.shields.io/badge/Alpine.js-3-8BC0D0?logo=alpinedotjs&logoColor=white)](https://alpinejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev)
[![Node.js](https://img.shields.io/badge/Node-24-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![pnpm](https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-Static_Assets-F38020?logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com)

## Overview

D&D Companion is a static-first SSG compendium that hosts the campaign's house rules alongside four interactive tools:

- **Dice Roller**: rolls 4d6-drop-lowest ability scores for character creation.
- **Feat Explorer**: browses and filters feats by ability, book, and level.
- **Point Buy**: allocates ability scores with the standard 5e point-buy calculator.
- **XML Character Viewer**: parses Fantasy Grounds character XML at build time into character cards and pages.

Interactivity runs as small Alpine.js components on top of the static HTML. The Alpine runtime is injected site-wide, so the pages ship without a UI framework runtime.

## Tech stack

| Layer | Technology |
| --- | --- |
| Site framework | Astro 7 (SSG) + Starlight |
| Interactivity | Alpine.js components |
| Styling | Tailwind v4 |
| Character data | fast-xml-parser build pipeline |
| Diagrams | Mermaid |
| Tests | Vitest |
| Hosting | Cloudflare Workers static assets |
| Infrastructure | Terraform |
| Toolchain | devbox / Node 24 |

## Quick start

Prerequisites:

- Node 24
- pnpm 11
- Optional: devbox, which pins Node 24 and pnpm for the repo

The runtime and package-manager requirements are enforced at install time: `package.json` declares `engines.node` and `packageManager`, and `pnpm-workspace.yaml` sets `engineStrict`, so `pnpm install` on the wrong Node or pnpm fails with a clear message rather than an obscure build failure later.

```sh
pnpm install
pnpm dev
```

The [impeccable](https://github.com/pbakaus/impeccable) design skill is vendored
as a pinned git submodule (see [ADR-0008](docs/adr/0008-vendor-impeccable-skill-as-submodule.md)).
It is not needed to build or run the site, but agents cannot load the skill
until it is checked out:

```sh
git submodule update --init --recursive
```

or `make submodule-init`. Run `make submodule-update` to deliberately bump the
pinned version.

Per AGENTS.md, start the dev server in background mode:

```sh
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Commands

| Command | Action |
| --- | --- |
| `pnpm dev` | Start the local dev server at `localhost:4321` |
| `pnpm build` | Build the production site to `./dist/` |
| `pnpm preview` | Preview the production build locally |
| `pnpm typecheck` | Run Astro diagnostics; use `CI=true pnpm typecheck` for noninteractive runs |
| `pnpm lint` | Lint `.astro`, `.ts`, and `.js` files with ESLint, zero warnings allowed |
| `pnpm test` | Run the Vitest unit tests |
| `pnpm astro` | Run the Astro CLI |
| `make check` | Run every gate: lint, typecheck, test, build |
| `make lint` | ESLint, the same gate `pnpm lint` runs |
| `make typecheck` | Astro diagnostics with `CI=true`, the same gate `pnpm typecheck` runs |
| `make test` | Vitest unit tests, the same gate `pnpm test` runs |
| `make build` | Production build to `./dist/`, the same gate `pnpm build` runs |
| `make help` | Print every target, grouped |
| `make capture` | Write `desktop.png` and `mobile.png` for design review |
| `make measure` | Measure a rendered page: overflow, contrast, tap, pointer |
| `make handbook` | Print the book - a cover, a contents and the eight house rules - as one A4 PDF under `tmp/`, plus the committed manifest. Not published yet |
| `make handbook-art` | Write the committed parchment tile and footer ornament (`ARGS='--check'` fails when stale) |
| `make submodule-init` | Check out the pinned Impeccable skill submodule |
| `make submodule-update` | Bump Impeccable to upstream HEAD and relink |
| `make submodule-link` | Relink the skill for `IMPECCABLE_PROVIDER=<harness>` |
| `make upgrade` | Interactive. Upgrades Astro and rewrites `package.json` |
| `make clean-tmp` | Delete `tmp/` files older than three days, then the directories they empty |

The table lists every make target; run `make help` for the same set grouped with live descriptions.

## Project structure

Committed layout, with generated output annotated:

```text
.github/                 Dependabot config; weekly dependency updates (not part of the site build)
.opencode/               Dev-time tooling; not part of the site build
  lib/
    design-review/       Browser capture, page measurement, and handbook generators run by make
.github/                 Dependabot config for pnpm and terraform manifests
docs/                    Architecture decisions, specs, audits, and agent workflow docs
  adr/                   Architecture decision records (ADR 0001 - 0026)
  agents/                Issue tracker, triage, and domain conventions
  audits/                Dated design and rendered-verification reports
  fonts-licensing.md     Font provenance and license obligations
  specs/                 Feature specifications
public/                  Static assets served as-is
  fg/
    avatar/              Character portrait images
    party.json           Current party roster
  fonts/                 Self-hosted webfont files
  handbook/
    manifest.json        Committed record of the last handbook run; the staleness gate
    ornament.svg         Generated footer rule, drawn in the gold rule colour
    parchment.png        Generated 256px sRGB paper tile, tiled by the print stylesheet
scripts/                 Content extraction and CI helper scripts
src/
  assets/
    fantasy-grounds-sheets/  Committed source Fantasy Grounds .xml character sheets (111 files)
  alpine.ts              Site-wide Alpine entrypoint: every Alpine.data registration
  components/
    IconifyIcon.astro    Zero-JS Iconify icon component, used from MDX
    ThemeProvider.astro  Starlight theme override, injected via astro.config.mjs
    ThemeSelect.astro    Starlight theme override, injected via astro.config.mjs
    dice-roller/         Dice Roller Alpine.js component
    feats-explorer/      Feat Explorer Alpine.js component
    point-buy/           Point Buy Alpine.js component
    rulebook-index/      Site index DM screen the homepage mounts
    xml-viewer/          XML Character Viewer components (CharSearch, CompactAbilityGrid, LanguagesFeats, PartyView, SavesTable, SectionHeader, SkillsTable, SpellcastingPanel, WeaponsTable, XmlCard)
  content.config.ts      Docs content collection config, loaded by Starlight
  content/
    docs/                Starlight Markdown and MDX content
  generated/             gitignored: characters.json, rebuilt on every dev/build
  layouts/
    PrintDocument.astro  Chrome-free shell every printed handbook document renders into
  pages/
    fantasy-grounds/
      characters/
        [slug].astro     Prerendered Character page route
    handbook/
      print.astro        Inert print route the handbook generator renders
      spike-fixture.astro  Two-sheet regression fixture for the handbook renderer
  styles/                Tailwind v4 entry, theme CSS, the print stylesheet, and the shared WCAG contrast helper the colour tests use
  test-utils/
    alpine-dom.ts        Mounts a component and boots a real Alpine over it
  types/                 Shared ambient declarations
  utils/                 XML parsing and build pipeline modules
terraform/               Cloudflare infrastructure as code
worker/                  Cloudflare Worker static assets entrypoint
astro.config.mjs         Astro, Starlight, Alpine.js, and Mermaid setup plus the XML hook
wrangler.jsonc           Cloudflare Workers static assets config
devbox.json              Pinned Node 24 / pnpm toolchain
Makefile                 Verification gates, design review captures, skill submodules, and upgrades; run make help
AGENTS.md                Agent workflow and repo conventions
CONTEXT.md               Domain glossary
SPEC.md                  Technical specification
```

Build output and local scratch space (`dist/`, `.astro/`, `src/generated/`, `tmp/`, `.scratch/`) are gitignored and never committed.

## Architecture

### Least client-side JavaScript

The site is statically generated: every page ships as HTML and CSS, and no UI framework runtime ships to the browser. Interactive behavior lives in small Alpine.js components scoped to the component that needs it, each registered once in the shared entrypoint at `src/alpine.ts`. The Alpine runtime is injected site-wide by `@astrojs/alpinejs`, so new interactivity belongs in a scoped component wired into that entrypoint, not in a second UI framework bundle.

### Build-time Fantasy Grounds XML pipeline

`astro.config.mjs` registers an `xml-character-viewer` integration whose `astro:config:setup` hook runs on every Astro startup, dev and build, so the generated data exists before any page renders. The hook calls `buildXmlCharacters()` in `src/utils/build-xml-characters.ts`, which:

1. Reads the committed Fantasy Grounds `.xml` sheets under `src/assets/fantasy-grounds-sheets`.
2. Parses each Character sheet with `fast-xml-parser` (through `src/utils/parse-character-xml.ts`) into a `CharacterData` record.
3. Resolves each avatar path with the `.jpg` -> `.png` -> `faceless.svg` fallback.
4. Writes `src/generated/characters.json`, the single build-time character artifact, which is gitignored and rebuilt on every dev server start and production build.
5. Removes any stale legacy copy under `.astro/generated/` left by an older dual-write.

Every consumer - Party View, Char Search, character pages, and tests - reads that artifact through the typed loader in `src/utils/generated-characters.ts` (`getCharacters()`, `getCharacter(filename)`), so there is one shape and one source of truth.

`src/generated/characters.json` feeds the Character viewer at build time. A Card (`XmlCard`) renders one Character sheet's data in a Display mode, small, medium, or large, chosen at build time by the page that mounts the Card. The route in `src/pages/fantasy-grounds/characters/[slug].astro` uses `getStaticPaths()` to turn every generated entry into a prerendered Character page: one Character sheet shown as a single full-width large Card, with no server code at runtime.

## Rendering conventions

These follow the accepted ADRs under `docs/adr/`:

- **Icons**: render decorative Iconify icons with `IconifyIcon.astro`. The component reads SVG data from local `@iconify-json` packages at build time, so no Iconify API network call is made and offline builds still render icons; it ships zero client-side JavaScript. See [ADR 0001](docs/adr/0001-icon-component.md).
- **Diagrams**: `mermaid` code fences render through the `astro-mermaid` integration registered in `astro.config.mjs`, which loads Mermaid only on pages that contain a diagram. See [ADR 0007](docs/adr/0007-mermaid-rendering-strategy.md).
- **Admonitions**: Starlight supports exactly four types - `:::note`, `:::tip`, `:::caution`, and `:::danger`. Docusaurus-era `info` and `warning` admonitions are not supported and must not be used. See [ADR 0004](docs/adr/0004-starlight-admonitions.md).
- **Tables**: Markdown content tables are striped with a transparent header row and alternating gradient data rows in the golden-forest theme. See [ADR 0005](docs/adr/0005-table-row-striping-pattern.md).

## Content authoring

Campaign content lives as Markdown and MDX under `src/content/docs/`. Reach for MDX when a page needs components or interactivity; plain Markdown covers most rules text.

The Starlight sidebar groups are configured in `astro.config.mjs`:

| Group | Source |
| --- | --- |
| D&D rule fixes | autogenerated from `dnd/` |
| D&D Tools | autogenerated from `dnd-tools/` |
| Fantasy Grounds | explicit slugs under `fantasy-grounds/` |
| Handbook | explicit slug `handbook`, the printed handbook's publisher page |

The first two groups autogenerate from their directory, so a new page appears as soon as it lands. The Fantasy Grounds group lists explicit slugs instead, so new pages there must be added to the sidebar by hand. The Handbook group carries the one page that is not house rules: it states the printed handbook's version and edition date and that the PDF is not published yet, and it lives outside `dnd/` so the Handbook is not printed into itself. The sidebar is global to the content pages. It is not on every page: the prerendered Character pages opt out, because `src/pages/fantasy-grounds/characters/[slug].astro` sets `hasSidebar={false}`, so all 111 character pages render without one. The former Guides group was retired: its XmlCard test page is still built at `src/content/docs/guides/xml-card-test.mdx`, but its front matter sets `sidebar.hidden`, so it is reachable by URL only and never appears in the sidebar.

Admonitions follow the restriction listed under [Rendering conventions](#rendering-conventions): only the four Starlight types are allowed.

Fonts are self-hosted; their licenses and provenance are documented in [docs/fonts-licensing.md](docs/fonts-licensing.md).

## Deployment and security

The site deploys to Cloudflare Workers with static assets instead of the legacy Pages workflow, following [ADR 0003](docs/adr/0003-workers-static-assets-over-pages.md).

- `wrangler.jsonc` points `main` at `./worker/index.js` and `assets.directory` at `./dist`, so a deploy uploads the built site and serves it from Workers.
- `astro.config.mjs` sets `site` to the public origin `https://dnd-companion.lorien.cloud`, the Terraform `custom_domain` value. Starlight's bundled `@astrojs/sitemap` integration needs it to emit `sitemap-index.xml` and absolute canonical URLs; without it the build warns and skips the sitemap. Keep this in sync with `custom_domain` in `terraform/terraform.tfvars`.
- `worker/index.js` is a static-assets passthrough: its `fetch` handler returns `env.ASSETS.fetch(request)`. It exists because the Terraform `cloudflare_workers_script` resource requires script content; asset routing still comes from `wrangler.jsonc`.
- The build runs on Node 24, pinned by `devbox.json` (`nodejs_24` plus `pnpm`).

Infrastructure is managed as code in `terraform/`:

- `terraform/main.tf` declares the `cloudflare_workers_script` and an optional `cloudflare_workers_custom_domain`; Workers creates and owns the DNS record for the custom domain (a separate record resource always conflicts with it, API error 81062), so no record is declared. The Zero Trust Access resources are an Email OTP (`onetimepin`) identity provider and one self-hosted application per protected path, with an allow policy scoped to the configured email list attached inline under `policies` (provider v5 inlined the application-scoped policy resource).
- Resources created in the Cloudflare dashboard are adopted with `terraform import` before the first apply. `terraform/Makefile` wraps the worker and domain imports (`make import-worker`, `make import-domain`); see [ADR 0002](docs/adr/0002-infrastructure-import-existing-resources.md).
- Secrets and account identifiers stay out of git: they live in the gitignored `terraform.tfvars` or in environment variables. Copy the committed template [terraform/terraform.tfvars.example](terraform/terraform.tfvars.example) to `terraform/terraform.tfvars` and fill in real values. This README documents the approach only, never the values.
- [terraform/.terraform.lock.hcl](terraform/.terraform.lock.hcl) is committed on purpose so every operator gets the same pinned provider versions. State, plans, tfvars, and `.terraform/` stay ignored. If the lock file goes missing, restore it with `git checkout -- terraform/.terraform.lock.hcl` before running `terraform init`; see `make help` in `terraform/`.

### Wrangler deploy path (historical note)

Workers Builds configuration is dashboard-only. The Cloudflare Terraform provider (v5, as of the dependabot provider bump) has no resource for build or deploy commands, so `terraform/` manages the worker script, the custom-domain binding, and Access only. The dashboard is the single source of truth for the build settings, so a wrangler version bump happens there by hand and Terraform cannot drift-correct it.

Nothing in this repository pins the wrangler CLI, so the following is a historical record rather than an instruction to follow. At the 2026-09-24 deploy the dashboard's build settings used `npx wrangler@4.139.0 deploy` and `npx wrangler@4.139.0 versions upload`. That deploy hit a 404 from a brand-new wrangler release the npm registry had not finished propagating, which is why the floating `npx wrangler` was avoided then; a floating specifier re-resolves on every build and would hit the same race whenever a release is fresh. Because no file here records or enforces the version or the date, check the dashboard before relying on either.

## Documentation and workflow

The repo keeps its documentation next to the code it describes:

- [docs/adr/README.md](docs/adr/README.md) indexes the architecture decision records. Only `accepted` ADRs are binding, so check status before relying on a decision.
- [docs/specs/README.md](docs/specs/README.md) indexes the feature specifications.
- [docs/audits/](docs/audits/) collects dated design and rendered-verification reports, including the account of what a synthesized tap and an emulated pointer profile do and do not establish.
- [docs/fonts-licensing.md](docs/fonts-licensing.md) records the provenance and license obligations of the self-hosted fonts.
- [CONTEXT.md](CONTEXT.md) is the domain glossary. Use its vocabulary in code, tests, and docs.
- [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md), [docs/agents/triage-labels.md](docs/agents/triage-labels.md), and [docs/agents/domain.md](docs/agents/domain.md) record the issue tracker, triage label, and domain doc conventions.
- [AGENTS.md](AGENTS.md) is the canonical guide for agents and contributors: development, verification, and workflow rules.

Spec-driven development is the default workflow:

1. Read `docs/specs/README.md` and match the task to a spec via its **tags** and **description**; load only the relevant spec.
2. Read the ADRs listed in the spec's `adr_constraints` front matter.
3. Implement per the spec's plan, and draft an ADR plus update the index if a new architectural decision was made.
4. When done, set the spec `status: archived`; do not delete the folder.

Template: `docs/specs/_TEMPLATE.md`.

Workflow rules:

- Never push to master directly. Every change lands through a pull request for review.
- Always merge PRs with squash (`gh pr merge <number> --squash`); the repo does not allow merge commits, and squash keeps history linear with one conventional commit per PR.
- Run `pnpm lint`, `CI=true pnpm typecheck`, `pnpm test`, and `pnpm build` before opening a PR.

## Licensing

This project is all rights reserved. There is no `LICENSE` file: the site code and campaign content are not licensed for reuse or redistribution.

Third-party assets keep their own licenses. Fonts are documented in [docs/fonts-licensing.md](docs/fonts-licensing.md): Bookinsanity is used under CC-BY-SA 4.0 and Cinzel under the SIL Open Font License 1.1.
