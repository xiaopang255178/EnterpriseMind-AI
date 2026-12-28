# -*- coding: utf-8 -*-
"""Build the EnterpriseMind AI Android WebView APK (version-aware output name).

Run from the repo root with:  python deploy/scripts/build_apk.py
Reads version from version.json -> release/EnterpriseMind-AI-Android-v{version}.apk
"""
import importlib.util
import json
import os
import shutil
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))["version"]

SDK = Path(r"D:\em-apk-tools\android-sdk")
BT = SDK / "build-tools" / "34.0.0"
ANDROID_JAR = SDK / "platforms" / "android-34" / "android.jar"
JDK = Path(r"D:\em-apk-tools\jdk\jdk-17.0.21.1+2")
WORK = Path(r"D:\em-apk-build")
KEYSTORE = Path(r"D:\纯AI学习软件\.temp\em-apk-keys\enterprisemind-test.jks")
OUT = ROOT / "release" / f"EnterpriseMind-AI-Android-v{VERSION}.apk"
OUT_NAME = OUT.name

ENV = dict(os.environ)
ENV["JAVA_HOME"] = str(JDK)
ENV["PATH"] = str(JDK / "bin") + os.pathsep + ENV.get("PATH", "")


def run(args):
    print(">", " ".join(str(a) for a in args))
    r = subprocess.run(args, env=ENV, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.stdout.strip():
        print(r.stdout.strip()[:2000])
    if r.returncode != 0:
        print("STDERR:", r.stderr[-3000:])
        raise SystemExit(f"command failed: {args[0]} exit {r.returncode}")
    return r


def ensure_keystore() -> None:
    if KEYSTORE.exists():
        return
    KEYSTORE.parent.mkdir(parents=True, exist_ok=True)
    run([str(JDK / "bin" / "keytool.exe"), "-genkeypair", "-keystore", str(KEYSTORE), "-alias", "enterprisemind",
         "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000",
         "-storepass", "enterprisemind", "-keypass", "enterprisemind",
         "-dname", "CN=EnterpriseMind AI, O=EnterpriseMind, C=CN"])


def main():
    if WORK.exists():
        shutil.rmtree(WORK)
    (WORK / "src" / "com" / "enterprisemind" / "app").mkdir(parents=True)
    (WORK / "assets").mkdir()
    (WORK / "gen").mkdir()
    (WORK / "classes").mkdir()
    (WORK / "dexout").mkdir()

    shutil.copy(ROOT / "deploy" / "android-webview" / "MainActivity.java", WORK / "src" / "com" / "enterprisemind" / "app" / "MainActivity.java")
    shutil.copy(ROOT / "deploy" / "android-webview" / "AndroidManifest.xml", WORK / "AndroidManifest.xml")
    shutil.copytree(ROOT / "mobile" / "dist", WORK / "assets" / "www")

    spec = importlib.util.spec_from_file_location("em_icon", ROOT / "deploy" / "android-webview" / "make_icon.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    for name, size in mod.DENSITIES.items():
        folder = WORK / "res" / f"mipmap-{name}"
        folder.mkdir(parents=True, exist_ok=True)
        mod.make_icon(size).save(folder / "ic_launcher.png")

    run([str(BT / "aapt2.exe"), "compile", "--dir", str(WORK / "res"), "-o", str(WORK / "compiled.zip")])
    run([str(BT / "aapt2.exe"), "link", "-o", str(WORK / "base.apk"),
         "-I", str(ANDROID_JAR), "--manifest", str(WORK / "AndroidManifest.xml"),
         "-R", str(WORK / "compiled.zip"), "--java", str(WORK / "gen"), "--auto-add-overlay"])

    java_files = [
        str(WORK / "gen" / "com" / "enterprisemind" / "app" / "R.java"),
        str(WORK / "src" / "com" / "enterprisemind" / "app" / "MainActivity.java"),
    ]
    run([str(JDK / "bin" / "javac.exe"), "-encoding", "UTF-8", "-source", "8", "-target", "8",
         "-bootclasspath", str(ANDROID_JAR), "-classpath", str(ANDROID_JAR),
         "-d", str(WORK / "classes")] + java_files)
    run([str(JDK / "bin" / "jar.exe"), "cf", str(WORK / "classes.jar"), "-C", str(WORK / "classes"), "."])
    run(["cmd", "/c", str(BT / "d8.bat"), "--release", "--min-api", "26", "--lib", str(ANDROID_JAR),
         "--output", str(WORK / "dexout"), str(WORK / "classes.jar")])

    dex = WORK / "dexout" / "classes.dex"
    if not dex.exists():
        raise SystemExit("classes.dex not produced")

    unsigned = WORK / "unsigned.apk"
    shutil.copy(WORK / "base.apk", unsigned)
    with zipfile.ZipFile(unsigned, "a", zipfile.ZIP_DEFLATED) as z:
        z.write(dex, "classes.dex")
        for f in sorted((WORK / "assets" / "www").rglob("*")):
            if f.is_file():
                z.write(f, "assets/www/" + f.relative_to(WORK / "assets" / "www").as_posix())

    aligned = WORK / "aligned.apk"
    run([str(BT / "zipalign.exe"), "-f", "-p", "4", str(unsigned), str(aligned)])

    ensure_keystore()
    staged = WORK / OUT_NAME
    if staged.exists():
        staged.unlink()
    run(["cmd", "/c", str(BT / "apksigner.bat"), "sign", "--ks", str(KEYSTORE), "--ks-key-alias", "enterprisemind",
         "--ks-pass", "pass:enterprisemind", "--key-pass", "pass:enterprisemind",
         "--out", str(staged), str(aligned)])
    run(["cmd", "/c", str(BT / "apksigner.bat"), "verify", "--print-certs", str(staged)])
    run([str(BT / "aapt2.exe"), "dump", "badging", str(staged)])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(staged, OUT)
    print("APK OK:", OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()