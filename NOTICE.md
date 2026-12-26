# Third-party software

The SPK bundles the unmodified WebAssembly build of [libheif-js 1.23.7](https://www.npmjs.com/package/libheif-js/v/1.23.7) under its own LGPL terms. The two upstream license files are included in the package under ui/. Source and build instructions are available from [libheif-js](https://github.com/catdad-experiments/libheif-js) and [libheif](https://github.com/strukturag/libheif/tree/v1.23.7). See package-lock.json for the exact npm archive and integrity digest. To use a modified library, replace node_modules/libheif-js/libheif-wasm/libheif-bundle.js after npm ci and run python3 build.py again.

Synology, DSM and File Station are trademarks of Synology Inc. No File Station distribution or NAS backup is included.
