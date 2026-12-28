# Security

## Report a vulnerability privately

If the repository's GitHub **Security** tab offers **Report a vulnerability**, use that private form. If it is unavailable, ask the maintainers for a private contact without posting technical details publicly.

Include the affected client and Core versions, a short explanation of the impact, and a sanitized reproduction if it is needed. Do not include live secrets, install codes, or someone else's conversations. Do not test against a node you do not control.

## Deployment boundary

Builds of the 1.4 line connect to a node over plain **HTTP inside the local network**: passwords and messages are protected by the Wi-Fi password alone, and a device in the same network can read them or pretend to be the node. The app accepts HTTP only for private addresses and `.local` names, binds a stored session to its gateway address, and warns when another node answers at the saved address; the warning catches mix-ups, not attackers. Do not expose the gateway on the Internet or weaken Android or firewall protections to make a connection work. Versions 0.2.4 and 0.2.5 required HTTPS.

Build and dependency checks are described in the [dependency security policy](docs/DEPENDENCY_SECURITY.md). The mobile repository uses public CI without a deploy key for the private Core repository.
