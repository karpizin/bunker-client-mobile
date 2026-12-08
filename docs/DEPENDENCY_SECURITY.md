# Dependency security policy

The mobile client uses two audit gates:

- `npm run audit:runtime` blocks high and critical findings in packages shipped
  with the application.
- `npm run audit:tooling` blocks moderate, high and critical findings in the complete dependency
  tree, including native build tools.

Dependency versions are pinned in `package.json` and `package-lock.json` so CI
and releases evaluate the same tree. Updates must pass lint, web build, Android
sync, and both audit gates without `npm audit --force`.

As of 2026-10-08 the complete dependency tree has no known npm advisories.
Capacitor remains on 8.5.3; its Xcode parser is constrained to patched
`uuid 11.1.1`, avoiding the unsafe npm-proposed CLI downgrade to 8.4.3.
The 0.2.4 maintenance update pins patched build-only archive, glob and lint
dependencies without downgrading Capacitor or suppressing the audit. CI runs
Android sync and fails on every new moderate-or-higher tooling advisory.
