"""Build a reproducible Komari upload ZIP. Never archive the whole checkout."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

version = json.loads(Path("komari-theme.json").read_text())["version"]
root = Path("release")
root.mkdir(exist_ok=True)
target = root / f"Skirk-{version}.zip"
folders = list(Path("dist/assets").glob(f"starfall-{version}-*"))
if len(folders) != 1 or folders[0].name not in Path("dist/index.html").read_text():
    raise SystemExit("Build the theme before packaging")
paths = [Path(name) for name in ("LICENSE", "README.md", "preview.png",
                               "komari-theme.json", "dist/index.html")]
paths.extend(sorted(p for p in folders[0].rglob("*") if p.is_file()))
with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
    for path in paths:
        info = ZipInfo(path.as_posix(), (2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(target) as archive:
    assert archive.testzip() is None
print(target, len(paths), "files")
