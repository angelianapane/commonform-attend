# Security reporting

The v0.1.0-alpha candidate is supported for synthetic-data evaluation. Production HR use is outside its scope.

Use GitHub private vulnerability reporting if enabled. Otherwise contact the repository owner through an established private channel. Include the affected version or commit, the relevant feature and potential impact, and supporting evidence from a synthetic setup. Keep credentials, identifiable records, and verification photos out of reports. Coordinate disclosure with the maintainer.

## Security model

The server checks role permissions and PostgreSQL row-level security scopes tenant records. Password hashes use salted scrypt. Sessions use random opaque tokens, HTTP-only cookies and a 12-hour absolute expiry. The runtime database login is trusted to set tenant context. Restrict its network access, keep it out of browsers, and separate it from the operator login.

The app uses database-backed authentication and write limits plus exact POST origin checks. Deploy behind HTTPS with ingress limits for authentication and expensive read endpoints. Photo uploads are opt-in, byte- and pixel-bounded, re-encoded, privately stored and expiry-checked. Device verification has limited assurance.

MFA, self-service recovery, real-device validation and wider independent security testing remain open. See the [privacy](docs/privacy.md) and [deployment](docs/deployment.md) guides.
