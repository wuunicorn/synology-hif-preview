# Synology HIF Preview · Agent installation and verification guide

[中文](AGENTS.md) · [English README](README.en.md)

This guide covers [v1.0.0](https://github.com/wuunicorn/synology-hif-preview/releases/tag/v1.0.0). Respond in the user's language. Use these steps for deployment only. If the user asks for an explanation, inspection, development or code review, leave the NAS unchanged.

## Choose how to assist

- **Automated installation.** If the user has authorized the target and operations and you have SSH, administrator access and the DSM interface, proceed through verification. Respect authorization already given.
- **Assisted installation.** Complete the steps you can perform. For DSM sign-in, unsigned package warnings, sudo passwords or two-factor authentication, ask the user to handle that step locally, then resume. Never request, record or forward passwords, private keys, verification codes, cookies or tokens.
- **Chat-only guidance.** Give instructions suited to the user's system, one step at a time. Ask only for the non-sensitive output needed to proceed. Distinguish user-reported results from your own observations.

Identify the target NAS, connection method and approved HIF test folder from the user's context. Ask only for missing details. Do not guess hosts, scan networks or browse unrelated private folders. Without SSH, begin with DSM checks and leave terminal steps to someone with authorized access. Do not open ports, disable host verification or relax DSM security settings.

Before writing, explain the impact. The unsigned SPK runs without root privileges. A separate administrator script changes File Station assets shared by all users and triggers a rebuild of the DSM JavaScript configuration cache. Obtain authorization for both steps if needed. No browser extension or Synology Photos installation is required.

## 1. Run read-only checks

Verify the host identity before connecting. On first connection, ask the user to verify the SSH fingerprint through a trusted channel. Run these commands in an SSH session on the target NAS.

```sh
hostname
uname -m
grep -E '^(productversion|buildnumber|smallfixnumber)=' /etc.defaults/VERSION
grep '^version=' /var/packages/FileStation/INFO
command -v python3
if test -f /var/packages/PoemHIF/INFO; then
  grep '^version=' /var/packages/PoemHIF/INFO
fi
cd /var/packages/FileStation/target/ui/file_browser && sha256sum FileBrowser.js FileBrowser.js.gz config
```

The tested environment was DSM 7.4.1, File Station 1.4.4-2221, an x86_64 NAS and Safari on macOS. Record all three hashes. Verify that `/usr/bin/python3` is available. Stop before writing if the File Station version differs, files are missing, a legacy experimental patch is present or the hashes are unexpected. Report the mismatch. Never edit the expected hashes to force compatibility.

If `1.0.0-0010` is installed, check whether it is enabled and working. If it is, skip to verification. For any other installed version, check its migration instructions before proceeding. Do not downgrade automatically.

## 2. Download and verify the release

Use a new empty directory on the local computer. Download all three assets from the same tag with GitHub CLI. The NAS account is never needed for external services.

```sh
gh release download v1.0.0 --repo wuunicorn/synology-hif-preview --pattern PoemHIF-1.0.0.spk --pattern integrate.py --pattern SHA256SUMS
shasum -a 256 -c SHA256SUMS
```

Without GitHub CLI, download the assets from the release link above. On Linux you can use `sha256sum -c SHA256SUMS`. Both files must report `OK`. Compare against the published SHA-256 values below. Locally built packages can differ. Checksums do not authenticate the publisher.

```text
127aaad5b09454bfd9b472e24a263301ef93d914c460d058db189173e5634abf  PoemHIF-1.0.0.spk
043fb6f9e14495036276fc9b9c863dba80a37130d2fc4cf741fb41fe580894f1  integrate.py
```

Review the [integration helper](https://github.com/wuunicorn/synology-hif-preview/blob/v1.0.0/integrate.py), package scripts and preview code. Transfer all three files via the verified SSH connection or File Station to a new private folder in the user's NAS home directory. Do not overwrite existing files. Run the remaining commands from that folder on the NAS. Check each result before continuing.

```sh
sha256sum -c SHA256SUMS
sudo /usr/bin/python3 -I integrate.py check
```

A clean installation should report `Supported original files`. With a prior backup, `Supported files` means the current files passed the helper's checks. Verify the service separately. Investigate any errors before proceeding. Stop here for an inspection-only request.

## 3. Install and enable the package

For a new installation, choose one method. If a risk prompt requires user action, explain the risk and wait for the user to confirm it locally.

- **DSM interface.** Open Package Center → Manual Install, select the local `PoemHIF-1.0.0.spk`, confirm and start the package.
- **Command line.** With authorization and a supported system, run `sudo /usr/syno/bin/synopkg install "$PWD/PoemHIF-1.0.0.spk"` on the NAS. Inspect both the response and installed files. A zero exit code can accompany an error. Avoid running both installation methods simultaneously.

```sh
grep '^version=' /var/packages/PoemHIF/INFO
cat /usr/syno/synoman/webman/3rdparty/PoemHIF/enabled.txt
```

Expect `1.0.0-0010` and `hif-10`. If stopped, start the package in Package Center or run `sudo /usr/syno/bin/synopkg start PoemHIF` and recheck. Apply the integration once both values match.

```sh
sudo /usr/bin/python3 -I integrate.py apply
sudo sha256sum /var/lib/PoemHIF-original/FileBrowser.js /var/lib/PoemHIF-original/FileBrowser.js.gz /var/lib/PoemHIF-original/config
sha256sum /var/packages/FileStation/target/ui/file_browser/FileBrowser.js /var/packages/FileStation/target/ui/file_browser/FileBrowser.js.gz /var/packages/FileStation/target/ui/file_browser/config
```

On first application the helper backs up and verifies the originals before replacing files individually. Confirm `Verified apply`. Compare backup hashes with the originals and live hashes with the helper output. Keep the backup and matching restore script private. If File Station becomes unusable, follow the recovery steps below.

## 4. Verify in File Station

1. Reload DSM, open the approved local folder and select thumbnail view. Verify actual photo content and report the number displayed out of the total. Check that different filenames show the corresponding photos.
2. If authorized, copy an approved sample into a private test directory under an unused name such as `新照片 01.hif`. Refresh the folder and check that a thumbnail appears automatically. Leave the original untouched. Clean up only unchanged copies created for this test. Without write authorization, use an existing recent file or mark this test as unverified.
3. Double-click a thumbnail. Verify the rendered image and dimensions, press Esc to return and check that ordinary files remain accessible. Do not share photos or screenshots externally.
4. For generic icons, check package status, folder permissions and view mode. Retry in a fresh session before considering browser cache issues. Avoid clearing all browser data. For individual failures, record the camera model, file size and non-sensitive errors to distinguish format issues from integration failures. Avoid repeated reinstalls.
5. Without UI access, ask the user to verify the first three items and report the results. Installation success, matching hashes or an HTTP 200 alone cannot establish that images display correctly.

Previews are generated on demand. The NAS serves the code and the browser decodes files using the current DSM session. There is no background disk scan. Full reads are limited to 100 MiB, fallback decoding to 64 megapixels and displayed previews to 3200 pixels on the long edge.

## 5. Restore and report

To temporarily disable previews, stop the package and reload DSM. Before uninstalling or upgrading File Station, restore the original files with the matching helper saved at installation. Run the following commands if the user requests rollback or if this change breaks File Station and recovery is authorized.

```sh
sudo /usr/bin/python3 -I integrate.py restore
sha256sum /var/packages/FileStation/target/ui/file_browser/FileBrowser.js /var/packages/FileStation/target/ui/file_browser/FileBrowser.js.gz /var/packages/FileStation/target/ui/file_browser/config
```

Confirm `Verified restore` or `Already original`, compare the three hashes with the originals and reopen File Station. Uninstall only if requested. If the helper refuses to restore because of a version, hash or backup mismatch, preserve the current state and report the discrepancy. Do not force an overwrite.

Report the target versions, changes, test coverage, directly verified results, user-confirmed results, backup location, restore command and any remaining gaps. If blocked, identify the exact step and who can complete it.
