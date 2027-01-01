# -*- coding: utf-8 -*-
"""Build the EnterpriseMind AI Android app (native Jetpack Compose, Material 3 Expressive).

Run from the repo root with:  python deploy/scripts/build_apk.py
Reads version from version.json -> release/EnterpriseMind-AI-Android-v{version}.apk

原生工程位于 android/（Kotlin + Jetpack Compose + material3 1.5.0 Expressive API），
使用 Gradle 9.8.2 / AGP 9.4.1 / JDK 17 / Android SDK platform 37.1（compileSdk 37.1）构建，
release 使用既有签名证书（em-apk-keys/enterprisemind-test.jks）。
"""
import json
import os
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))["version"]
ANDROID_DIR = ROOT / "android"
OUT = ROOT / "release" / f"EnterpriseMind-AI-Android-v{VERSION}.apk"

JDK = Path(r"D:\em-apk-tools\jdk\jdk-17.0.21.1+2")
SDK = Path(r"D:\em-apk-tools\android-sdk")
BUILD_TOOLS = SDK / "build-tools" / "37.0.0"
GRADLE_GLOB = "gradle-9.8.2*"


def find_gradle() -> Path:
    wrapper = Path(os.environ.get("GRADLE_USER_HOME", str(Path.home() / ".gradle"))) / "wrapper" / "dists"
    for d in sorted(wrapper.glob(f"{GRADLE_GLOB}/*/{GRADLE_GLOB}/bin/gradle.bat")):
        return d
    raise SystemExit(f"gradle 9.8.2 not found under {wrapper}")


ENV = dict(os.environ)
ENV["JAVA_HOME"] = str(JDK)
ENV["ANDROID_HOME"] = str(SDK)
ENV["ANDROID_SDK_ROOT"] = str(SDK)
ENV["PATH"] = str(JDK / "bin") + os.pathsep + ENV.get("PATH", "")


def run(args, cwd=None) -> None:
    print(">", " ".join(str(a) for a in args))
    r = subprocess.run(args, env=ENV, cwd=cwd)
    if r.returncode != 0:
        raise SystemExit(f"command failed: {args[0]} exit {r.returncode}")


def main() -> None:
    gradle = find_gradle()
    run([str(gradle), ":app:assembleRelease", "--console=plain"], cwd=str(ANDROID_DIR))
    apk = ANDROID_DIR / "app" / "build" / "outputs" / "apk" / "release" / "app-release.apk"
    if not apk.exists():
        raise SystemExit("release apk not produced: " + str(apk))

    # 校验签名与版本信息
    verifier = BUILD_TOOLS / "apksigner.bat"
    r = subprocess.run(
        ["cmd", "/c", str(verifier), "verify", "--print-certs", str(apk)],
        env=ENV,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    print("\n".join(r.stdout.splitlines()[:2]))
    if r.returncode != 0:
        raise SystemExit("apk signature verify failed: " + r.stderr[-400:])
    aapt = subprocess.run(
        [str(BUILD_TOOLS / "aapt2.exe"), "dump", "badging", str(apk)],
        env=ENV,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    first = aapt.stdout.splitlines()[0] if aapt.stdout else ""
    print(first[:220])
    if f"versionName='{VERSION}'" not in first:
        raise SystemExit("apk versionName mismatch: " + first[:200])

    OUT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(apk, OUT)
    print("APK OK:", OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
