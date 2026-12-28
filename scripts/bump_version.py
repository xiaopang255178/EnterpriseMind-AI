# -*- coding: utf-8 -*-
"""Bump the EnterpriseMind AI version and sync it everywhere.

Usage:
  python scripts/bump_version.py patch|minor|major
  python scripts/bump_version.py --set 0.3.0
  python scripts/bump_version.py --show

Synced places:
  - version.json (single source of truth)
  - backend/app/core/config.py (app_version)
  - frontend / desktop / mobile package.json (version)
  - frontend / desktop / mobile src/App.tsx (APP_VERSION, APP_VERSION_CODE)
  - deploy/android-webview/AndroidManifest.xml (versionCode / versionName)
  - release/release.json (version / version_code / download_url file names)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION_FILE = ROOT / "version.json"


def read_version() -> dict:
    return json.loads(VERSION_FILE.read_text(encoding="utf-8"))


def main() -> None:
    args = sys.argv[1:]
    if not args or args[0] in ("--show", "show"):
        print(json.dumps(read_version(), ensure_ascii=False))
        return

    data = read_version()
    current = str(data["version"])

    if args[0] == "--set":
        if len(args) < 2:
            raise SystemExit("用法: bump_version.py --set x.y.z")
        new = args[1]
    else:
        major, minor, patch = (int(x) for x in current.split("."))
        kind = args[0]
        if kind == "major":
            major, minor, patch = major + 1, 0, 0
        elif kind == "minor":
            minor, patch = minor + 1, 0
        elif kind == "patch":
            patch += 1
        else:
            raise SystemExit("用法: bump_version.py patch|minor|major | --set x.y.z | --show")
        new = f"{major}.{minor}.{patch}"

    if new == current:
        raise SystemExit("版本号未变化")
    if not re.fullmatch(r"\d+\.\d+\.\d+", new):
        raise SystemExit(f"版本号格式应为 x.y.z: {new}")

    new_code = int(data.get("version_code", 1)) + 1
    VERSION_FILE.write_text(
        json.dumps({"version": new, "version_code": new_code}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    # 1. backend config
    path = ROOT / "backend" / "app" / "core" / "config.py"
    text = path.read_text(encoding="utf-8")
    text = re.sub(r'app_version: str = "[^"]*"', f'app_version: str = "{new}"', text)
    path.write_text(text, encoding="utf-8")

    # 2. package.json versions
    for sub in ("frontend", "desktop", "mobile"):
        p = ROOT / sub / "package.json"
        pkg = json.loads(p.read_text(encoding="utf-8"))
        pkg["version"] = new
        p.write_text(json.dumps(pkg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # 3. APP_VERSION / APP_VERSION_CODE in apps
    for sub in ("frontend", "desktop", "mobile"):
        p = ROOT / sub / "src" / "App.tsx"
        text = p.read_text(encoding="utf-8")
        text = re.sub(r"const APP_VERSION = '[^']*'", f"const APP_VERSION = '{new}'", text, count=1)
        text = re.sub(r"const APP_VERSION_CODE = \d+", f"const APP_VERSION_CODE = {new_code}", text, count=1)
        p.write_text(text, encoding="utf-8")

    # 4. Android manifest
    p = ROOT / "deploy" / "android-webview" / "AndroidManifest.xml"
    text = p.read_text(encoding="utf-8")
    text = re.sub(r'android:versionCode="\d+"', f'android:versionCode="{new_code}"', text, count=1)
    text = re.sub(r'android:versionName="[^"]*"', f'android:versionName="{new}"', text, count=1)
    p.write_text(text, encoding="utf-8")

    # 5. release.json
    p = ROOT / "release" / "release.json"
    rel = json.loads(p.read_text(encoding="utf-8"))
    for platform in ("android", "windows"):
        item = rel.setdefault(platform, {})
        item["version"] = new
        item["version_code"] = new_code
        url = item.get("download_url", "")
        item["download_url"] = re.sub(r"-v\d+\.\d+\.\d+\.(apk|zip)$", rf"-v{new}.\1", url)
    p.write_text(json.dumps(rel, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"version: {current} -> {new} (version_code {new_code})")
    print("已同步: version.json, backend config, 3x package.json, 3x App.tsx, AndroidManifest.xml, release/release.json")
    print("下一步: 重建三端 + 运行 deploy/scripts/build_apk.py 与 build_windows.py → 上传 VPS → 验证 health / updates/latest")


if __name__ == "__main__":
    main()