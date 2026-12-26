"""Exercise the integration on an invented fixture, never on the live NAS."""

import gzip
import io
import sys
import tarfile
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import integrate as mod

with tempfile.TemporaryDirectory() as tmp:
    mod.target = Path(tmp) / "ui"
    mod.target.mkdir()
    mod.backup = Path(tmp) / "backup"
    js = b"var html='<img defaulticon=\"{icon}\">';"
    cfg = b'{"FileBrowser.js":["1.4.4-2221","1.4.4-2221"],"jszip.min.js":[]}'
    files = [js, gzip.compress(js), cfg]
    for n, b in zip(mod.names, files):
        (mod.target / n).write_bytes(b)
    mod.hashes = mod.digest(files)
    mod.run("apply", False)
    changed = mod.read(mod.target)
    assert (
        gzip.decompress(changed[1]) == changed[0] and b"PoemHIF/view.js" in changed[0]
    )
    mod.run("apply", False)
    (mod.target / "config").write_bytes(b"unknown")
    try:
        mod.run("restore", False)
    except RuntimeError:
        pass
    else:
        raise AssertionError("version guard")
    assert (mod.target / "config").read_bytes() == b"unknown"
    (mod.target / "config").write_bytes(changed[2])
    mod.run("restore", False)
    assert mod.read(mod.target) == files
with tarfile.open("dist/PoemHIF-1.0.0.spk") as pkg:
    assert pkg.getmember("scripts/start-stop-status").mode == 0o755
    with tarfile.open(
        fileobj=io.BytesIO(pkg.extractfile("package.tgz").read())
    ) as payload:
        assert set(payload.getnames()) == {
            "ui/" + n
            for n in [
                "config",
                "view.js",
                "worker.js",
                "libheif.js",
                "LICENSE.libheif",
                "LICENSE.libheif-js",
            ]
        }
