package com.enterprisemind.app.data

data class AuthUser(
    val id: Int = 0,
    val org_id: Int = 0,
    val email: String = "",
    val display_name: String = "",
    val username: String = "",
    val status: String = "active",
    val is_platform_admin: Boolean = false,
    val roles: List<String> = emptyList(),
    val permissions: List<String> = emptyList(),
)

data class LoginData(val accessToken: String = "", val user: AuthUser = AuthUser())

data class Kb(
    val id: Int = 0,
    val org_id: Int = 0,
    val name: String = "",
    val description: String = "",
    val category: String = "",
    val tags: List<String> = emptyList(),
    val status: String = "active",
    val created_at: String = "",
    val updated_at: String = "",
    val document_count: Int = 0,
    val member_count: Int = 0,
)

data class DocumentItem(
    val id: Int = 0,
    val kb_id: Int = 0,
    val filename: String = "",
    val file_type: String = "",
    val file_size: Long = 0,
    val status: String = "",
    val error_message: String = "",
    val version: Int = 1,
    val created_at: String = "",
    val updated_at: String = "",
)

data class Citation(
    val index: Int = 0,
    val document_id: Int = 0,
    val source: String = "",
    val snippet: String = "",
)

data class AskResult(
    val answer: String = "",
    val refused: Boolean = false,
    val citations: List<Citation> = emptyList(),
    val conversation_id: Int = 0,
    val message_id: Int = 0,
    val notice: String? = null,
)

data class Conversation(
    val id: Int = 0,
    val kb_id: Int? = null,
    val title: String = "",
    val updated_at: String = "",
)

data class ChatMessage(
    val id: Int = 0,
    val role: String = "user",
    val content: String = "",
    val citations: List<Citation> = emptyList(),
    val created_at: String = "",
)

data class OrgUser(
    val id: Int = 0,
    val org_id: Int = 0,
    val username: String = "",
    val email: String = "",
    val display_name: String = "",
    val status: String = "active",
    val roles: List<String> = emptyList(),
)

data class Chunk(
    val id: Int = 0,
    val document_id: Int = 0,
    val chunk_index: Int = 0,
    val content: String = "",
)

data class OrgInfo(
    val id: Int = 0,
    val name: String = "",
    val slug: String = "",
    val status: String = "active",
    val allow_member_add: Boolean = true,
)

/* ── 本地持久化的数据（DataStore） ── */
data class Session(val token: String = "", val user: AuthUser = AuthUser())

data class TaskItem(
    val id: String,
    val title: String,
    val note: String = "",
    val due: String = "",
    val status: String = "todo", // todo / doing / done
    val createdAt: Long = 0L,
)

data class RecentDoc(
    val docId: Int,
    val kbId: Int,
    val name: String,
    val kind: String = "",
    val viewedAt: Long = 0L,
)

data class NotifyPrefs(
    val system: Boolean = true,
    val kbUpdate: Boolean = true,
    val taskRemind: Boolean = true,
)
