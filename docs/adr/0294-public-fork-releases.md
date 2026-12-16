# 0294. Public releases of LazyAgents

Accepted 2026-12-16.

The private development repository can contain identifying commit metadata and local reports. Older desktop
builds could also carry a GitHub credential. Publish a reviewed source snapshot in an independent public
repository and retain each release's matching tag. Keep attribution and the fork's existing signature keys.

The build reads no release credentials into the client. Desktop updates accept the exact public bundle for
the manifest version. Native updates query GitHub anonymously and retain manifest signature and hash checks.
The workflow stages only the expected files and uses a fixed release note. The release procedure and its
manual checks are in [PUBLIC_RELEASE.md](../../PUBLIC_RELEASE.md).

## Separate build, signing and publication

Private main is the development baseline. After the private push, synchronize a scanned Git tree onto
the reviewed public parent with a fresh public identity. Stop if the remote moved. Keep a separate
public commit history and publish the same README on both branches.

Build a candidate on public main without signing credentials. In private Actions, compare the filtered
source tree, the workflow and its run identity, and verify the downloaded artifacts before signing.
The maintainer's CLI relays the two signatures and public build identifiers. Only the public publication
workflow can write releases. It rechecks the build, both signatures and every uploaded digest before
publishing, then updates the desktop feed. Each workflow uses its own short-lived GitHub token.
