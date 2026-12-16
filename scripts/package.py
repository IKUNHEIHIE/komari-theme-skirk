"""Build and verify the installable ZIP. Only include runtime files and notices."""
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify(archive, version):
    names = archive.namelist()
    require(len(names) == len(set(names)) <= 10000, "Duplicate entries or too many files")
    require(archive.testzip() is None, "ZIP checksum failure")
    require("dist/index.html" in names and "komari-theme.json" in names, "Missing entry point or manifest")
    for entry in archive.infolist():
        require(not entry.filename.startswith("/") and ".." not in Path(entry.filename).parts
                and "\\" not in entry.filename, "Invalid path")
        require(entry.file_size <= 128 << 20, "Individual asset too large")
    require(sum(f.file_size for f in archive.infolist()) <= 512 << 20, "Extracted theme too large")
    manifest = json.loads(archive.read("komari-theme.json"))
    # The issue processor requires plain strings, even though Komari accepts i18n.
    for key in ("name", "short", "version", "author", "description"):
        value = manifest.get(key)
        require(isinstance(value, str) and value.strip(), f"Invalid field for market submission: {key}")
    require(manifest["short"] == "Skirk" and manifest["version"] == version, "Unexpected theme or version")
    preview = archive.read(manifest["preview"])
    require(preview.startswith(b"\x89PNG\r\n\x1a\n") and len(preview) <= 10 << 20, "Invalid preview PNG")
    for path in re.findall(r'(?:src|href)="/(assets/[^"]+)"', archive.read("dist/index.html").decode()):
        require("dist/" + path in names, f"Missing asset {path}")


def package():
    version = json.loads(Path("package.json").read_text())["version"]
    require(re.fullmatch(r"\d+\.\d+\.\d+", version), "Invalid version")
    folder, = Path("dist/assets").glob(f"starfall-{version}-*")
    require(folder.name in Path("dist/index.html").read_text(), "Build the theme before packaging")
    root = Path("release")
    root.mkdir(exist_ok=True)
    target = root / f"Skirk-{version}.zip"
    paths = [Path(name) for name in ("LICENSE", "INSTALL.md", "CHANGELOG.md", "THIRD_PARTY.md",
                                     "preview.png", "komari-theme.json", "dist/index.html")]
    paths.extend(sorted(p for p in folder.rglob("*") if p.is_file()))
    with ZipFile(target, "w") as archive:
        for path in paths:
            require(not path.is_symlink(), "Symlink in runtime assets")
            info = ZipInfo(path.as_posix(), (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)
    require(target.stat().st_size <= 100 << 20, "ZIP exceeds market download limit")
    with ZipFile(target) as archive:
        verify(archive, version)
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    target.with_suffix(".zip.sha256").write_text(f"{digest}  {target.name}\n")
    print(target, len(paths), "files", digest)


if __name__ == "__main__":
    package()
