import gzip
import hashlib
import os
import shutil
import sys
import tempfile
from pathlib import Path

target = Path("/var/packages/FileStation/target/ui/file_browser")
backup = Path("/var/lib/PoemHIF-original")
names = ["FileBrowser.js", "FileBrowser.js.gz"]
hashes = [
    "d4caf3dc50a3e57cc43c5e5b402465ab074364ad11e6f31ac6bf7287944f3700",
    "498ca61690ef44f12557022aebd2b09cd2c6478fe435274acef4364e1df1d2c1",
]


def check(ok):
    if not ok:
        raise RuntimeError(
            "Unexpected File Station version, file or backup. No blind overwrite."
        )


def read(d):
    return [(d / n).read_bytes() for n in names]


def digest(b):
    return [hashlib.sha256(x).hexdigest() for x in b]


def write(d, n, b, ref):
    fd, tmp = tempfile.mkstemp(dir=d)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(b)
            f.flush()
            os.fsync(fd)
        st = ref.stat()
        if os.geteuid() == 0:
            os.chown(tmp, st.st_uid, st.st_gid)
        os.chmod(tmp, st.st_mode & 0o777)
        os.replace(tmp, d / n)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


names.append("config")
hashes.append("771edfbc052213c4cc2e5739e3939ada8dc46777af012a17066da97b0a98b19f")


def build(orig):
    a = orig[0]
    k = b'<img defaulticon="{icon}"'
    check(a.count(k) == 1)
    js = (
        a.replace(
            k,
            b'<img data-hif-path="{[this.htmlEncode(values.path)]}" defaulticon="{icon}"',
        )
        + b"""
;(()=>{if(window.__poemHifLoaded)return;window.__poemHifLoaded=true;
const s=document.createElement('script');s.src='/webman/3rdparty/PoemHIF/view.js?v=10';document.head.appendChild(s)})();
"""
    )
    cfg = orig[2]
    i = cfg.index(b'"FileBrowser.js":')
    j = cfg.index(b'"jszip.min.js":', i)
    part = cfg[i:j]
    check(part.count(b"1.4.4-2221") == 2)
    return [
        js,
        gzip.compress(js, mtime=0),
        cfg[:i] + part.replace(b"1.4.4-2221", b"1.4.4-2221-hif10") + cfg[j:],
    ]


def run(action, live=True):
    cur = read(target)
    if action == "restore" and digest(cur) == hashes:
        print("Already original")
        return
    if not backup.exists():
        check(action == "apply" and digest(cur) == hashes)
        with tempfile.TemporaryDirectory(dir=backup.parent) as td:
            tmp = Path(td) / "original"
            tmp.mkdir(mode=0o700)
            for n in names:
                shutil.copyfile(target / n, tmp / n)
            check(digest(read(tmp)) == hashes)
            tmp.rename(backup)
    orig = read(backup)
    check(digest(orig) == hashes)
    new = build(orig)
    check(all(c in (a, b) for c, a, b in zip(cur, orig, new)))
    if action == "apply" and live:
        ui = Path("/usr/syno/synoman/webman/3rdparty/PoemHIF")
        check(
            (ui / "enabled.txt").read_text() == "hif-10" and (ui / "view.js").is_file()
        )
    dest = new if action == "apply" else orig
    check(read(target) == cur)
    if action == "check":
        print("Supported files", digest(cur))
        return
    try:
        for n, b, c in zip(names, dest, cur):
            if b != c:
                write(target, n, b, target / n)
        check(read(target) == dest)
        cache = Path("/var/cache/js_config_parser/config/DSM.json")
        if live and cache.is_file():
            shutil.copyfile(cache, backup / ("DSM.json.before-" + action))
            cache.unlink()
    except Exception:
        for n, b in zip(names, cur):
            if (target / n).read_bytes() != b:
                write(target, n, b, target / n)
        raise
    print("Verified", action, digest(dest))


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("check", "apply", "restore"):
        sys.exit("Usage: python3 -I integrate.py check|apply|restore")
    if sys.argv[1] == "check" and not backup.exists():
        check(digest(read(target)) == hashes)
        print("Supported original files")
    else:
        run(sys.argv[1])
