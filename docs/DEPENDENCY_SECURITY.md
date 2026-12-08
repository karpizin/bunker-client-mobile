# Dependency security policy

The mobile client uses two audit gates:

- `npm run audit:runtime` blocks high and critical findings in packages shipped
  with the application.
- `npm run audit:tooling` blocks moderate, high and critical findings in the complete dependency
  tree, including native build tools.

Dependency versions are pinned in `package.json` and `package-lock.json` so CI
and releases evaluate the same tree. Updates must pass lint, web build, Android
sync, and both audit gates without `npm audit --force`.

Audit results are time-sensitive; run both commands on the exact lockfile rather
than relying on a historical clean result. The public branch keeps Capacitor on
8.5.3 and pins affected transitive build dependencies through the npm overrides.
Treat overrides as temporary compatibility decisions: check upstream fixes and
reverify lint, web build and Android sync before removing a pin.
