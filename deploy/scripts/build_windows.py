# -*- coding: utf-8 -*-
"""Package the EnterpriseMind AI desktop app (Electron portable dir -> versioned zip).

Run from the repo root with:  python deploy/scripts/build_windows.py
Reads version from version.json -> release/EnterpriseMind-AI-Windows-v{version}.zip

打包时会把安装目录内所有文件/目录的修改时间统一设为本次构建时间（Electron 官方包内是固定的
1980-01-01 时间戳），并在桌面已解压的客户端文件夹存在时同步替换其内容。
"""
import json
import os
import shutil
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))["version"]

ELECTRON_DIST = ROOT / "desktop" / "node_modules" / "electron" / "dist"
BUILD = Path(r"D:\纯AI学习软件\.temp\em-electron-build")
APP_NAME = "EnterpriseMind-AI"
OUT_ZIP = ROOT / "release" / f"EnterpriseMind-AI-Windows-v{VERSION}.zip"


def stamp_tree(root: Path, ts: float) -> None:
    """把目录内所有文件与目录的修改时间统一为 ts（先子项后父目录，避免父目录时间被改写）。"""
    for p in sorted(root.rglob("*"), key=lambda x: len(x.parts), reverse=True):
        os.utime(p, (ts, ts))
    os.utime(root, (ts, ts))


def sync_desktop(src: Path, name: str) -> None:
    """若桌面存在已解压的同名客户端文件夹，用新构建内容覆盖（保留构建时间戳）。"""
    dst = Path.home() / "Desktop" / name
    if not dst.exists():
        print("desktop app folder not found, skip sync:", dst)
        return
    failed = 0
    for item in src.iterdir():
        target = dst / item.name
        try:
            if item.is_dir():
                if target.exists():
                    shutil.rmtree(target)
                shutil.copytree(item, target)
            else:
                shutil.copy2(item, target)
        except Exception as e:  # 例如程序正在运行，exe 被占用
            failed += 1
            print("  sync failed:", item.name, e)
    print("desktop app synced:", dst, "(failed items: %d)" % failed)


def main():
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
    shutil.copy(ROOT / "desktop" / "electron" / "main.cjs", app / "electron" / "main.cjs")
    shutil.copytree(ROOT / "desktop" / "dist", app / "dist")
    (app / "package.json").write_text(
        json.dumps(
            {
                "name": "enterprisemind-ai-desktop",
                "version": VERSION,
                "private": True,
                "main": "electron/main.cjs",
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    built_at = time.time()
    stamp_tree(app_dir, built_at)

    OUT_ZIP.parent.mkdir(parents=True, exist_ok=True)
    if OUT_ZIP.exists():
        OUT_ZIP.unlink()
    print("zipping ...")
    archive = shutil.make_archive(str(OUT_ZIP)[:-4], "zip", root_dir=str(BUILD), base_dir=APP_NAME)
    print("done", archive, Path(archive).stat().st_size, "bytes")
    sync_desktop(app_dir, APP_NAME)


if __name__ == "__main__":
    main()
