# -*- coding: utf-8 -*-
"""平台级设置（platform_settings 表，key='general' 一行 JSON）。

读取时与默认值合并，写入时只接受已知字段。
"""
import os

from sqlalchemy.orm import Session

from app.models import PlatformSetting

SETTINGS_KEY = "general"
REGISTER_MODES = ("open", "invite", "closed")


def _defaults() -> dict:
    return {
        "register_mode": os.environ.get("REGISTER_MODE", "open"),
        "default_quota_qa": 100,
        "default_quota_docs": 20,
    }


def get_platform_settings(db: Session) -> dict:
    data = _defaults()
    row = db.get(PlatformSetting, SETTINGS_KEY)
    if row is not None and isinstance(row.value, dict):
        for key in list(data.keys()):
            if key in row.value and row.value[key] is not None:
                data[key] = row.value[key]
    if data.get("register_mode") not in REGISTER_MODES:
        data["register_mode"] = "open"
    return data


def update_platform_settings(db: Session, patch: dict) -> dict:
    data = get_platform_settings(db)
    for key in list(data.keys()):
        if key in patch and patch[key] is not None:
            data[key] = patch[key]
    if data.get("register_mode") not in REGISTER_MODES:
        data["register_mode"] = "open"
    row = db.get(PlatformSetting, SETTINGS_KEY)
    if row is None:
        row = PlatformSetting(key=SETTINGS_KEY, value={})
        db.add(row)
    row.value = dict(data)
    db.flush()
    return data


def ensure_platform_settings(db: Session) -> dict:
    """首次运行时写入默认设置行（幂等，不覆盖已修改的值）。"""
    if db.get(PlatformSetting, SETTINGS_KEY) is None:
        db.add(PlatformSetting(key=SETTINGS_KEY, value=dict(_defaults())))
        db.flush()
    return get_platform_settings(db)
