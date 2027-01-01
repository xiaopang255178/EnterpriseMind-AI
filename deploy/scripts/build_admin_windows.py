# -*- coding: utf-8 -*-
"""Package the standalone EnterpriseMind AI admin desktop app (Electron portable dir -> versioned zip).

Run from the repo root with:  python deploy/scripts/build_admin_windows.py

独立管理后台客户端通过 file:// 加载本地 admin.html，必须使用绝对后端地址：构建时从
desktop/.env.production（或环境变量 VITE_API_BASE_URL）读取后端地址注入 VITE_API_BASE_URL，
输出到 frontend/dist-admin 再打包。Web 端 /admin/ 仍使用 frontend/dist（相对地址，同源调用）。
打包时会把安装目录内所有文件/目录的修改时间统一设为本次构建时间，并在桌面已解压的客户端文件夹存在时同步替换其内容。
Output: release/EnterpriseMind-AI-Admin-Windows-v{version}.zip
"""
import json
import os
import shutil
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))["version"]

ELECTRON_DIST = ROOT / "desktop" / "node_modules" / "electron" / "dist"
BUILD = Path(r"D:\纯AI学习软件\.temp\em-electron-admin-build")
APP_NAME = "EnterpriseMind-AI-Admin"
OUT_ZIP = ROOT / "release" / f"EnterpriseMind-AI-Admin-Windows-v{VERSION}.zip"
DIST = ROOT / "frontend" / "dist-admin"


def api_base() -> str:
    v = os.environ.get("VITE_API_BASE_URL", "").strip()
    if v:
        return v.rstrip("/")
    for name in ("desktop/.env.production", "mobile/.env.production"):
        p = ROOT / name
        if p.exists():
            for line in p.read_text(encoding="utf-8").splitlines():
                if line.strip().startswith("VITE_API_BASE_URL="):
                    base = line.split("=", 1)[1].strip().rstrip("/")
                    if base:
                        return base
    raise SystemExit("未找到 VITE_API_BASE_URL：请在 desktop/.env.production 配置后端地址，或设置同名环境变量")


def build_dist(base: str) -> None:
    env = dict(os.environ)
    env["VITE_API_BASE_URL"] = base
    cmd = ["cmd", "/c", "npm", "run", "build", "--", "--outDir", "dist-admin", "--emptyOutDir"]
    print(">", " ".join(cmd), "| VITE_API_BASE_URL=" + base)
    r = subprocess.run(cmd, cwd=str(ROOT / "frontend"), env=env)
    if r.returncode != 0:
        raise SystemExit("frontend dist-admin build failed")
    if not (DIST / "admin.html").exists() or not list((DIST / "assets").glob("admin-*.js")):
        raise SystemExit("dist-admin missing admin.html / admin-*.js")
    # file:// 下相对地址无法请求后端，确认 API 地址确实打进了产物
    if not any(base in f.read_text(encoding="utf-8", errors="replace") for f in (DIST / "assets").glob("*.js")):
        raise SystemExit("dist-admin bundle 未包含 API 地址: " + base)
    print("dist-admin ok, API base embedded:", base)


def stamp_tree(root: Path, ts: float) -> None:
    """把目录内所有文件与目录的修改时间统一为 ts（先子项后父目录）。"""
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


def main() -> None:
    base = api_base()
    build_dist(base)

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
    shutil.copytree(DIST, app / "dist")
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
