# 0294. Public releases of LazyAgents

Accepted 2026-12-16.

The private development repository can contain identifying commit metadata and local reports. Older desktop
builds could also carry a GitHub credential. Publish a reviewed source snapshot in an independent public
repository and retain each release's matching tag. Keep attribution and the fork's existing signature keys.

The build reads no release credentials into the client. Desktop updates accept the exact public bundle for
the manifest version. Native updates query GitHub anonymously and retain manifest signature and hash checks.
The workflow stages only the expected files and uses a fixed release note. The release procedure and its
manual checks are in [PUBLIC_RELEASE.md](../../PUBLIC_RELEASE.md).
