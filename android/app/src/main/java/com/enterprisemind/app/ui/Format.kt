package com.enterprisemind.app.ui

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter

fun parseIso(iso: String?): LocalDateTime? {
    if (iso.isNullOrBlank()) return null
    val t = iso.trim()
    return runCatching { OffsetDateTime.parse(t).toLocalDateTime() }
        .recoverCatching { LocalDateTime.parse(t.substring(0, minOf(19, t.length))) }
        .recoverCatching { LocalDate.parse(t.substring(0, 10)).atStartOfDay() }
        .getOrNull()
}

fun fmtDateTime(iso: String?): String {
    val dt = parseIso(iso) ?: return iso?.take(10) ?: "—"
    val today = LocalDate.now()
    val d = dt.toLocalDate()
    val hm = dt.format(DateTimeFormatter.ofPattern("HH:mm"))
    return when (d) {
        today -> "今天 $hm"
        today.minusDays(1) -> "昨天 $hm"
        else -> "${d.format(DateTimeFormatter.ofPattern("MM-dd"))} $hm"
    }
}

fun fmtEpoch(ms: Long): String {
    val dt = LocalDateTime.ofInstant(java.time.Instant.ofEpochMilli(ms), java.time.ZoneId.systemDefault())
    val d = dt.toLocalDate()
    val hm = dt.format(DateTimeFormatter.ofPattern("HH:mm"))
    return when (d) {
        LocalDate.now() -> "今天 $hm"
        LocalDate.now().minusDays(1) -> "昨天 $hm"
        else -> "${d.format(DateTimeFormatter.ofPattern("MM-dd"))} $hm"
    }
}

fun fmtSize(bytes: Long): String = when {
    bytes <= 0 -> "—"
    bytes < 1024 -> "$bytes B"
    bytes < 1024 * 1024 -> String.format("%.1f KB", bytes / 1024.0)
    else -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
}

fun fileExt(name: String): String = name.substringAfterLast('.', "").uppercase()

fun greetingText(): String {
    val h = java.time.LocalTime.now().hour
    return when (h) {
        in 5..10 -> "早上好"
        in 11..13 -> "中午好"
        in 14..17 -> "下午好"
        else -> "晚上好"
    }
}

fun roleLabel(roles: List<String>): String = when {
    roles.contains("owner") -> "组织所有者"
    roles.contains("admin") -> "组织管理员"
    roles.contains("viewer") -> "只读成员"
    else -> "成员"
}

fun docStatusLabel(status: String): String = when (status) {
    "ready", "completed", "indexed", "done" -> "已就绪"
    "processing", "pending", "running", "queued" -> "处理中"
    "failed", "error" -> "处理失败"
    else -> status.ifBlank { "—" }
}
