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

Use a clean private checkout with its normal GitHub origin, Git, Python 3.11+, Docker, Bun 1.4.4 and
an authenticated GitHub CLI. On Windows the scanner uses Docker in the default WSL distribution.
Keep the public repository's history separate. Check both main branches and review the actual diff,
including any changes received from public contributors, before synchronizing. Commit the intended version
once in the server and desktop package files, Cargo, Tauri and bun.lock. Run the focused tests one file at a time.
Keep unrelated push and scheduled workflows disabled on the fork.

1. Run `bun run publish:source --base <reviewed-public-main-sha>` on the first sync. On subsequent syncs use
   `bun run publish:source`. The command pushes private main first, confirms it, scans committed blobs and
   creates a commit on public main with a noreply identity. Changes to public main stop the sync.
   Integrate and review those changes before supplying a new base. Inspect both refs before retrying a
   failed push. An identical snapshot needs no new commit.
2. Enable the private Fork sign workflow and the public Fork release and Fork publish workflows.
   Keep `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `WINDOWS_PFX_BASE64` and
   `WINDOWS_PFX_PASSWORD` in private Actions secrets only.
   Run `bun run publish:ota --check-key` to sign a test message and verify the existing updater key.
3. Run `bun run publish:ota --version <version> --build`. Wait for the public build to succeed.
   Check the run and its public commit. The unsigned candidate artifacts expire after one day.
4. Run `bun run publish:ota --version <version> --sign <public-build-run-id>`. The private workflow compares
   the filtered Git tree with the public commit, checks the workflow identity and archive hashes,
   validates the package checksums and signs only the native manifest and Mac updater bundle.
5. After signing succeeds, run `bun run publish:ota --version <version> --publish <private-sign-run-id>`.
   The local command passes the detached signatures (and the Windows Authenticode block) and public candidate identifiers to the public workflow.
   The publisher verifies the original files before creating the tag and checks each draft asset against the
   verified bytes. It updates the desktop feed last. An already published version must match those same files.

A failed build keeps the same version. Rerun the full candidate if its inputs expired or a new build attempt
is needed. Keep the tested candidate and signing run IDs for a publication retry. Do not move version tags.

After release, check the tag's source, `native.json`, its signature and the desktop manifest from a signed-out
session. Test the signed updates on a disposable Mac before announcing them. Preserve the public source tag
even if you withdraw an installer. The mobile signing and update channel is separate.
