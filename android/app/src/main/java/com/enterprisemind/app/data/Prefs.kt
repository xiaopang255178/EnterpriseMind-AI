package com.enterprisemind.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first
import org.json.JSONArray
import org.json.JSONObject

private val Context.emDataStore: DataStore<Preferences> by preferencesDataStore(name = "em_prefs")

private fun JSONArray?.strList(): List<String> {
    val out = ArrayList<String>()
    if (this != null) for (i in 0 until length()) out.add(optString(i))
    return out
}

internal object LocalCodec {
    fun userToJson(u: AuthUser): JSONObject = JSONObject().apply {
        put("id", u.id)
        put("org_id", u.org_id)
        put("email", u.email)
        put("display_name", u.display_name)
        put("username", u.username)
        put("status", u.status)
        put("is_platform_admin", u.is_platform_admin)
        put("roles", JSONArray(u.roles))
        put("permissions", JSONArray(u.permissions))
    }

    fun userFromJson(o: JSONObject): AuthUser = AuthUser(
        id = o.optInt("id"),
        org_id = o.optInt("org_id"),
        email = o.optString("email"),
        display_name = o.optString("display_name"),
        username = o.optString("username"),
        status = o.optString("status", "active"),
        is_platform_admin = o.optBoolean("is_platform_admin"),
        roles = o.optJSONArray("roles").strList(),
        permissions = o.optJSONArray("permissions").strList(),
    )

    fun sessionToJson(s: Session): String = JSONObject().put("token", s.token).put("user", userToJson(s.user)).toString()

    fun sessionFromJson(text: String): Session? = runCatching {
        val o = JSONObject(text)
        Session(o.optString("token"), userFromJson(o.optJSONObject("user") ?: JSONObject()))
    }.getOrNull()

    fun tasksToJson(list: List<TaskItem>): String {
        val arr = JSONArray()
        list.forEach { t ->
            arr.put(
                JSONObject()
                    .put("id", t.id)
                    .put("title", t.title)
                    .put("note", t.note)
                    .put("due", t.due)
                    .put("status", t.status)
                    .put("createdAt", t.createdAt)
            )
        }
        return arr.toString()
    }

    fun tasksFromJson(text: String): List<TaskItem> = runCatching {
        val arr = JSONArray(text)
        (0 until arr.length()).mapNotNull { i ->
            val o = arr.optJSONObject(i) ?: return@mapNotNull null
            TaskItem(
                id = o.optString("id"),
                title = o.optString("title"),
                note = o.optString("note"),
                due = o.optString("due"),
                status = o.optString("status", "todo"),
                createdAt = o.optLong("createdAt"),
            )
        }
    }.getOrDefault(emptyList())

    fun recentToJson(list: List<RecentDoc>): String {
        val arr = JSONArray()
        list.forEach { r ->
            arr.put(
                JSONObject()
                    .put("docId", r.docId)
                    .put("kbId", r.kbId)
                    .put("name", r.name)
                    .put("kind", r.kind)
                    .put("viewedAt", r.viewedAt)
            )
        }
        return arr.toString()
    }

    fun recentFromJson(text: String): List<RecentDoc> = runCatching {
        val arr = JSONArray(text)
        (0 until arr.length()).mapNotNull { i ->
            val o = arr.optJSONObject(i) ?: return@mapNotNull null
            RecentDoc(
                docId = o.optInt("docId"),
                kbId = o.optInt("kbId"),
                name = o.optString("name"),
                kind = o.optString("kind"),
                viewedAt = o.optLong("viewedAt"),
            )
        }
    }.getOrDefault(emptyList())

    fun notifyToJson(n: NotifyPrefs): String =
        JSONObject().put("system", n.system).put("kbUpdate", n.kbUpdate).put("taskRemind", n.taskRemind).toString()

    fun notifyFromJson(text: String): NotifyPrefs = runCatching {
        val o = JSONObject(text)
        NotifyPrefs(o.optBoolean("system", true), o.optBoolean("kbUpdate", true), o.optBoolean("taskRemind", true))
    }.getOrDefault(NotifyPrefs())
}

data class LocalState(
    val serverUrl: String?,
    val session: Session?,
    val themeMode: String,
    val tasks: List<TaskItem>,
    val recent: List<RecentDoc>,
    val notify: NotifyPrefs,
    val showCitations: Boolean,
)

/** 设备端持久化：会话、服务器地址、外观、任务、最近访问、通知偏好（DataStore Preferences）。 */
class Prefs(private val context: Context) {
    private val kServer = stringPreferencesKey("server_url")
    private val kSession = stringPreferencesKey("session")
    private val kTheme = stringPreferencesKey("theme_mode")
    private val kTasks = stringPreferencesKey("tasks")
    private val kRecent = stringPreferencesKey("recent")
    private val kNotify = stringPreferencesKey("notify")
    private val kShowCitations = booleanPreferencesKey("show_citations")

    suspend fun load(): LocalState {
        val p = context.emDataStore.data.first()
        return LocalState(
            serverUrl = p[kServer]?.takeIf { it.isNotBlank() },
            session = p[kSession]?.let { LocalCodec.sessionFromJson(it) },
            themeMode = p[kTheme] ?: "system",
            tasks = p[kTasks]?.let { LocalCodec.tasksFromJson(it) } ?: emptyList(),
            recent = p[kRecent]?.let { LocalCodec.recentFromJson(it) } ?: emptyList(),
            notify = p[kNotify]?.let { LocalCodec.notifyFromJson(it) } ?: NotifyPrefs(),
            showCitations = p[kShowCitations] ?: true,
        )
    }

    suspend fun saveServerUrl(url: String) = context.emDataStore.edit { it[kServer] = url }

    suspend fun saveSession(session: Session?) = context.emDataStore.edit {
        if (session == null) it.remove(kSession) else it[kSession] = LocalCodec.sessionToJson(session)
    }

    suspend fun saveTheme(mode: String) = context.emDataStore.edit { it[kTheme] = mode }

    suspend fun saveTasks(tasks: List<TaskItem>) = context.emDataStore.edit { it[kTasks] = LocalCodec.tasksToJson(tasks) }

    suspend fun saveRecent(list: List<RecentDoc>) = context.emDataStore.edit { it[kRecent] = LocalCodec.recentToJson(list) }

    suspend fun saveNotify(n: NotifyPrefs) = context.emDataStore.edit { it[kNotify] = LocalCodec.notifyToJson(n) }

    suspend fun saveShowCitations(v: Boolean) = context.emDataStore.edit { it[kShowCitations] = v }
}
