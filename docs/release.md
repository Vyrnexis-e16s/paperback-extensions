# Release and rollback

1. Land changes on `main`.
2. CI must pass unit tests, ID validation, and bundle.
3. Run `npm run health` (rate-limited). Do not promote sources that fail live checks as "verified working".
4. GitHub Pages publishes from `main` to the repository root, with a copy kept at `0.9/stable` so older install URLs still resolve.
5. Record the git commit SHA in `reports/releases/` with the toolchain version.

Rollback: revert the last commit on `main` and let Bundle and Deploy republish. Do not force-push unless the repository owner explicitly requests it.
