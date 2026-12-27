# Contributing

Thanks for helping improve Bunker AI Mobile. For environment setup and build commands, start with [Build and test](docs/DEVELOPMENT.md).

1. Start a focused branch from `develop` and open the pull request against `develop`. `main` is promoted from `develop` by maintainers; do not target it directly for routine changes.
2. Keep UI, contract and SDK changes identifiable in the diff. If an API assumption changes, update [compatibility](docs/COMPATIBILITY.md) and cover both acceptance and rejection cases.
3. Run the local checks and describe what you actually tested. For changes to networking, auth or audio, include the Android and Core versions and indicate whether a real device was used.
4. Let the required CI checks pass on the final revision before merging. Do not attach signing keys, APKs, database files, tokens, or unsanitized gateway logs to the pull request.

Good issues describe what you were trying to do, the client and Core versions, the expected result, and the first step that failed. Report security issues through [the private reporting guidance](SECURITY.md), not in a public issue.
