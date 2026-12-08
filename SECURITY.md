# Security

## Report a vulnerability privately

If the repository's GitHub **Security** tab offers **Report a vulnerability**, use that private form. If it is unavailable, ask the maintainers for a private contact without posting technical details publicly.

Include the affected client and Core versions, a short explanation of the impact, and a sanitized reproduction if it is needed. Do not include live secrets, install codes, or someone else's conversations. Do not test against a node you do not control.

## Deployment boundary

The **0.2.4 development candidate** requires HTTPS for LAN connections and binds a stored session to its gateway address. HTTP is allowed only on the development loopback endpoints, not on the LAN. Do not expose the gateway on the Internet, bypass certificate checks, or weaken Android or firewall protections to make a connection work. Earlier 0.2.3 builds do not provide the same transport guarantees.

Build and dependency checks are described in the [dependency security policy](docs/DEPENDENCY_SECURITY.md). The mobile repository uses public CI without a deploy key for the private Core repository.
