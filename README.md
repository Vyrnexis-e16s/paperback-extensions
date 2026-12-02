# Paperback Extensions (0.9)

Website: [https://vyrnexis-e16s.github.io/paperback-extensions/](https://vyrnexis-e16s.github.io/paperback-extensions/)

This repository publishes a Paperback 0.9 source catalog. Bundles are produced with `@paperback/toolchain` and `@paperback/types` **1.0.0-alpha.92**, the same public stack used by the current Inkdex registries.

The intended client is TestFlight **0.9 (209)**. Build **0.9 (208)** is kept as a regression target. Paperback 0.8 cannot install these bundles, and 208 warns that a downgrade is unsupported.

## Installation

On a device running Paperback 0.9, open the [catalog website](https://vyrnexis-e16s.github.io/paperback-extensions/):

```
https://vyrnexis-e16s.github.io/paperback-extensions/
```

Use **Add to Paperback** on that page, or paste the same URL in Settings → Extensions. The app reads `versioning.json` from the Pages path. A `github.com` repository URL will not install. On the catalog page, press `/` or `Ctrl+K` to find a source by name, or use the letter rail instead of scrolling the full list.

Until Pages is reachable, serve a local bundle on the same network as the phone:

```bash
npm ci
npm run bundle
npm run serve
```

Further notes are in [docs/installation](docs/installation/README.md).

## Scope

The catalog currently lists **418** unique source identifiers. Folder names follow upstream IDs so existing library rows continue to resolve when the original extension used the same identifier. One documented collision is `ManhuaPlus_liliana` (`manhuaplus.org` versus `manhuaplus.com`).

Compilation, typechecking, identifier validation, and unit tests have passed. Live checks so far are a reachability sample. In-app verification on a TestFlight device is still pending.

Published types 1.0.0-alpha.92 expose `MangaInfo.contentType` as `'comic' | 'novel'` only. Long-strip titles remain `comic`. Reader layout is handled in the app.

## Licence

The combined work is GPL-3.0-or-later because it includes Inkdex sources. MIT-licensed files remain MIT. Attribution is recorded in [NOTICE](NOTICE) and [LICENSES](LICENSES).
