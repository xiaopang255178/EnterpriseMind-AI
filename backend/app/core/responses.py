from typing import Any


def ok(data: Any = None, message: str = "ok") -> dict:
    """统一成功响应结构：{code, message, data}。"""
    return {"code": 0, "message": message, "data": data}