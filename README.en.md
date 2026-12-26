# Synology HIF Preview

[中文](README.md) · [Releases](https://github.com/wuunicorn/synology-hif-preview/releases/latest)

Browse camera .HIF files in the thumbnail view of File Station. Double-click a thumbnail to open a larger preview and press Escape to close it. Works without a browser extension or Synology Photos.

Tested on DSM 7.4.1, File Station 1.4.4-2221, x86_64 and Safari on macOS. This unofficial integration modifies File Station JavaScript, its compressed copy and the asset configuration for all users. The helper checks exact file hashes. Do not bypass the checks.

## Install with an agent

[Agent installation and verification guide](AGENTS.en.md)

Paste this request into your agent. An agent without terminal or browser access can guide you through each step.

> Follow https://github.com/wuunicorn/synology-hif-preview/blob/main/AGENTS.en.md to install HIF Preview on my NAS. Communicate in English. Check compatibility first, explain the impact and rollback plan, and automate the authorized steps. Let me handle sign-in, passwords and risk prompts locally. Verify thumbnails, a newly added file and double-click preview in File Station.

## Install and restore

1. Download the SPK, integrate.py and SHA256SUMS from the same release. Run `shasum -a 256 -c SHA256SUMS` and review the code before installing.
2. Manually install and start the unsigned SPK in Package Center. It runs without root privileges. Copy integrate.py into your private NAS home directory and connect over SSH.
3. In the script directory run `sudo /usr/bin/python3 -I integrate.py check`. If supported, run `sudo /usr/bin/python3 -I integrate.py apply`. Originals are saved in `/var/lib/PoemHIF-original`. The helper backs up and invalidates the DSM JS configuration cache.
4. Reload DSM or sign in using a fresh session. Open a local folder in thumbnail view. Stop the package and reload DSM to temporarily disable previews.

Before uninstalling or upgrading File Station, run `sudo /usr/bin/python3 -I integrate.py restore`. Verify the result before removing the package. Uninstalling alone leaves the integration in place. Stop on any hash mismatch.

## How it works

The NAS serves the viewer and decoder. The browser uses your DSM session to read images on demand when files appear in a folder. It looks for a JPEG in the first 384 KiB, then falls back to full-file decoding using the browser or a local libheif worker. No remote decoding service, background indexing or sidecar files. Full reads are limited to 100 MiB, worker decoding to 64 megapixels and displayed previews to 3200 pixels on the long edge. Large directories can be expensive. HDR rendering, remote mounts, mobile clients and other camera formats may vary.

## Build

Use Node.js 22, npm and Python 3.9+. Run `npm ci --ignore-scripts`, then `python3 build.py`. Test with `node tests/thumbnail.cjs` and `python3 tests/check.py`. Output is in dist/. Tests use synthetic fixtures.

Original code is [MIT licensed](LICENSE). See [NOTICE](NOTICE.md) for dependencies. Independent project, unaffiliated with Synology.
