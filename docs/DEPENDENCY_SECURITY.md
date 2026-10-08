# Dependency security policy

The mobile client uses two audit gates:

- `npm run audit:runtime` blocks high and critical findings in packages shipped
  with the application.
- `npm run audit:tooling` blocks critical findings in the complete dependency
  tree, including native build tools.

Dependency versions are pinned in `package.json` and `package-lock.json` so CI
and releases evaluate the same tree. Updates must pass lint, web build, Android
sync, and both audit gates without `npm audit --force`.

`@capacitor/cli` is a development dependency and is not packaged into the
mobile runtime. As of 2026-10-08, npm reports three moderate findings in its
Xcode project parsing chain. The npm proposal is a downgrade to Capacitor
8.4.3; the current 8.5.3 client remains in place until an upstream non-breaking
fix is available. CI still fails if this chain reaches critical severity or if
a high-severity finding enters the runtime dependency tree.
