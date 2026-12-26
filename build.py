"""Build from a strict allowlist. No NAS files or personal data required."""

import gzip
import hashlib
import io
import tarfile
from pathlib import Path


def archive(entries):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w", format=tarfile.GNU_FORMAT) as tar:
        for name, data in sorted(entries.items()):
            info = tarfile.TarInfo(name)
            info.uname = info.gname = "root"
            info.mode = 0o755 if name.startswith("scripts/") else 0o644
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    return buf.getvalue()


def main():
    dep = Path("node_modules/libheif-js")
    ui = {
        "ui/" + n: (Path("src/ui") / n).read_bytes()
        for n in ("view.js", "worker.js", "config")
    }
    ui["ui/libheif.js"] = (dep / "libheif-wasm/libheif-bundle.js").read_bytes()
    ui["ui/LICENSE.libheif"] = (dep / "libheif-wasm/LICENSE").read_bytes()
    ui["ui/LICENSE.libheif-js"] = (dep / "LICENSE").read_bytes()
    scripts = "preinst postinst preuninst postuninst preupgrade postupgrade start-stop-status".split()
    files = {
        n: (Path("pkg") / n).read_bytes()
        for n in ["INFO", "conf/privilege"] + ["scripts/" + s for s in scripts]
    }
    files["package.tgz"] = gzip.compress(archive(ui), mtime=0)
    out = Path("dist/PoemHIF-1.0.0.spk")
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(archive(files))
    print(hashlib.sha256(out.read_bytes()).hexdigest(), out)


if __name__ == "__main__":
    main()
