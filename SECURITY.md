# Security

## Report a vulnerability privately

If the repository's GitHub **Security** tab offers **Report a vulnerability**, use that private form. If it is unavailable, ask the maintainers for a private contact without posting technical details publicly.

Include the affected client and Core versions, a short explanation of the impact, and a sanitized reproduction if it is needed. Do not include live secrets, install codes, or someone else's conversations. Do not test against a node you do not control.

## Deployment boundary

The public client **0.2.3** is a development client for a compatible node on a trusted, isolated LAN. It connects to the gateway over HTTP. Secure token storage on the phone does not protect traffic in transit. Do not use this build with production credentials or expose the gateway on the Internet. Do not disable certificate checks, enable mixed content, or turn off Android or firewall protections to make a connection work.

Build and dependency checks are described in the [dependency security policy](docs/DEPENDENCY_SECURITY.md). The mobile repository uses public CI without a deploy key for the private Core repository.
