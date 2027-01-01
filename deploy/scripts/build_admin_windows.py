# -*- coding: utf-8 -*-
"""Package the standalone EnterpriseMind AI admin desktop app (Electron portable dir -> versioned zip).

Run from the repo root with:  python deploy/scripts/build_admin_windows.py
Uses the same Electron runtime as the PC client, but loads dist/admin.html (独立管理后台入口).
Output: release/EnterpriseMind-AI-Admin-Windows-v{version}.zip
"""
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))["version"]

ELECTRON_DIST = ROOT / "desktop" / "node_modules" / "electron" / "dist"
BUILD = Path(r"D:\纯AI学习软件\.temp\em-electron-admin-build")
APP_NAME = "EnterpriseMind-AI-Admin"
OUT_ZIP = ROOT / "release" / f"EnterpriseMind-AI-Admin-Windows-v{VERSION}.zip"


def main() -> None:
    if BUILD.exists():
        shutil.rmtree(BUILD)
    BUILD.mkdir(parents=True)
    app_dir = BUILD / APP_NAME
    print("copying electron dist ...")
    shutil.copytree(ELECTRON_DIST, app_dir)

    exe = app_dir / "electron.exe"
    if exe.exists():
        exe.rename(app_dir / f"{APP_NAME}.exe")

    res = app_dir / "resources"
    default_app = res / "default_app.asar"
    if default_app.exists():
        default_app.unlink()

    app = res / "app"
    (app / "electron").mkdir(parents=True)
    shutil.copy(ROOT / "deploy" / "admin-electron" / "main.cjs", app / "electron" / "main.cjs")
    shutil.copytree(ROOT / "frontend" / "dist", app / "dist")
    if not (app / "dist" / "admin.html").exists():
        raise SystemExit("frontend/dist/admin.html missing: run frontend build first")
    (app / "package.json").write_text(
        json.dumps(
            {
                "name": "enterprisemind-ai-admin",
                "productName": "EnterpriseMind AI 管理后台",
                "version": VERSION,
                "private": True,
                "main": "electron/main.cjs",
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    OUT_ZIP.parent.mkdir(parents=True, exist_ok=True)
    if OUT_ZIP.exists():
        OUT_ZIP.unlink()
    print("zipping ...")
    archive = shutil.make_archive(str(OUT_ZIP)[:-4], "zip", root_dir=str(BUILD), base_dir=APP_NAME)
    print("done", archive, Path(archive).stat().st_size, "bytes")


if __name__ == "__main__":
    main()
