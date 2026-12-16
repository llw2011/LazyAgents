# Publishing LazyAgents safely

LazyAgents is an independent fork of agentes.chat. Keep [LICENSE](LICENSE), [NOTICE](NOTICE),
[TRADEMARKS.md](TRADEMARKS.md), [FORK.md](FORK.md), the [setup license](packages/setup/LICENSE) and
the attribution in every About screen. Keep the complete buildable source of each released version available
at its matching tag. Set `SOURCE_URL` to the correct source when running a modified deployment.

## First public snapshot

1. Review the source changes in a clean checkout. Review tracked fixtures, media and metadata, owner names,
   external addresses, signing identities and workflows manually. Check the intended Git author and email
   with GitHub's privacy settings. Avoid publishing private branches, issues, Actions logs or old artifacts.
2. In Linux or WSL with Python 3, Git and Docker, run the commands below from the checkout. The last command
   writes a local archive only. It refuses to overwrite an existing export.
3. Inspect the archive and build it in a separate directory. Confirm that scripts have their execute bits,
   migrations are unchanged and the build uses Bun 1.4.4. Check the archive's file list before sharing.
4. Start a fresh repository from this reviewed snapshot, with a privacy-safe author and a new initial commit.
   Keep private Git history separate. Before pushing, review who can change the release workflow and tags.
   Do not reuse old binary releases. The old desktop build could contain a read token. Revoke the old
   credential and remove the obsolete build secret before distributing any client. Keep the signing key private.
5. Confirm that `llw2011/LazyAgents` is the intended public destination. Verify the source, license and notice
   without a GitHub login. Enable private security reporting and check the link in [SECURITY.md](SECURITY.md).

```sh
python3 scripts/fork/test_public_source.py
python3 scripts/fork/public-source.py --export
tar -tzf .data/lazyagents-source.tar.gz
```

Omit `--export` for a local check. The script reads committed Git blobs, omits internal reports under
`docs/reports/` and rejects unexpected files, links and submodules. It runs the pinned Gitleaks image
with the snapshot mounted read-only and networking disabled. Docker may need to download the image first.
The check stops on a scanner failure. A clean scan cannot identify every private address, photo or secret.
Keep signing material, environment files, databases, diagnostics and production credentials outside the source.

## Subsequent releases

Use the reviewed public checkout only. Keep the version consistent across server, desktop, Cargo and Tauri.
The `release-check` branch builds a candidate. A matching `v<version>` tag triggers publication.
Only create a release tag after the candidate passes and publication is authorized. See [FORK.md](FORK.md)
for signing settings. The workflow checks the public repository, scans the tagged source, verifies anonymous
access to NOTICE and verifies the native and desktop signatures. It rejects extra draft assets. Release notes
come from a fixed template and link to the source tag.

After release, check the tag's source, `native.json`, its signature and the desktop manifest from a signed-out
session. Test the signed updates on a disposable Mac before announcing them. Preserve the public source tag
even if you withdraw an installer. The mobile signing and update channel is separate.
