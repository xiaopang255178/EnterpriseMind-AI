package com.enterprisemind.app

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.enterprisemind.app.data.Api
import com.enterprisemind.app.data.ApiException
import com.enterprisemind.app.data.AuthUser
import com.enterprisemind.app.data.ChatMessage
import com.enterprisemind.app.data.Chunk
import com.enterprisemind.app.data.Conversation
import com.enterprisemind.app.data.DocumentItem
import com.enterprisemind.app.data.Kb
import com.enterprisemind.app.data.NotifyPrefs
import com.enterprisemind.app.data.OrgInfo
import com.enterprisemind.app.data.OrgUser
import com.enterprisemind.app.data.Prefs
import com.enterprisemind.app.data.RecentDoc
import com.enterprisemind.app.data.Session
import com.enterprisemind.app.data.TaskItem
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

const val DEFAULT_SERVER = "http://em.xiaopang.bond:13080"

/** 把用户填写的域名 / IP / 地址规范化为可作为 API 根地址的形式（缺协议时补 http://，去掉末尾斜杠）。 */
fun normalizeServer(raw: String): String {
    var s = raw.trim()
    if (s.isEmpty()) return DEFAULT_SERVER
    if (!s.startsWith("http://", ignoreCase = true) && !s.startsWith("https://", ignoreCase = true)) s = "http://$s"
    return s.trimEnd('/')
}

data class UiState(
    val ready: Boolean = false,
    val serverUrl: String = DEFAULT_SERVER,
    val session: Session? = null,
    val themeMode: String = "system",
    val tasks: List<TaskItem> = emptyList(),
    val recent: List<RecentDoc> = emptyList(),
    val notifyPrefs: NotifyPrefs = NotifyPrefs(),
    val showCitations: Boolean = true,
    /* 云端数据 */
    val kbs: List<Kb> = emptyList(),
    val kbsLoading: Boolean = false,
    val kbsError: String? = null,
    val docs: List<DocumentItem> = emptyList(),
    val docsLoading: Boolean = false,
    val kbDocs: Map<Int, List<DocumentItem>> = emptyMap(),
    val chunks: Map<Int, List<Chunk>> = emptyMap(),
    val org: OrgInfo? = null,
    val members: List<OrgUser> = emptyList(),
    val conversations: List<Conversation> = emptyList(),
    val messages: List<ChatMessage> = emptyList(),
    val currentConversationId: Int? = null,
    val asking: Boolean = false,
    val askError: String? = null,
    val lastNotice: String? = null,
    val loginLoading: Boolean = false,
    val loginError: String? = null,
    val toast: String? = null,
) {
    val user: AuthUser? get() = session?.user
    val token: String? get() = session?.token
}

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = Prefs(app)
    private val _ui = MutableStateFlow(UiState())
    val ui: StateFlow<UiState> = _ui.asStateFlow()

    init {
        viewModelScope.launch {
            val local = prefs.load()
            _ui.update {
                it.copy(
                    ready = true,
                    serverUrl = local.serverUrl ?: DEFAULT_SERVER,
                    session = local.session,
                    themeMode = local.themeMode,
                    tasks = local.tasks,
                    recent = local.recent,
                    notifyPrefs = local.notify,
                    showCitations = local.showCitations,
                )
            }
            if (local.session != null) refreshAll()
        }
    }

    /* ── 基础配置 ── */
    fun setTheme(mode: String) {
        _ui.update { it.copy(themeMode = mode) }
        viewModelScope.launch { prefs.saveTheme(mode) }
    }

    fun setServerUrl(raw: String) {
        val url = normalizeServer(raw)
        _ui.update { it.copy(serverUrl = url) }
        viewModelScope.launch { prefs.saveServerUrl(url) }
    }

    fun toast(message: String) = _ui.update { it.copy(toast = message) }

    fun clearToast() = _ui.update { it.copy(toast = null) }

    /* ── 登录 / 登出 ── */
    fun login(email: String, password: String) {
        val mail = email.trim()
        if (mail.isBlank() || password.isBlank()) {
            _ui.update { it.copy(loginError = "请输入邮箱和密码") }
            return
        }
        _ui.update { it.copy(loginLoading = true, loginError = null) }
        viewModelScope.launch {
            try {
                val data = Api.login(_ui.value.serverUrl, mail, password)
                val session = Session(token = data.accessToken, user = data.user)
                prefs.saveSession(session)
                _ui.update { it.copy(loginLoading = false, session = session, loginError = null) }
                refreshAll()
            } catch (e: Exception) {
                _ui.update { it.copy(loginLoading = false, loginError = e.message ?: "登录失败") }
            }
        }
    }

    fun logout() {
        val s = _ui.value.session
        viewModelScope.launch {
            if (s != null) Api.logout(_ui.value.serverUrl, s.token)
            prefs.saveSession(null)
            _ui.update {
                UiState(
                    ready = true,
                    serverUrl = it.serverUrl,
                    themeMode = it.themeMode,
                    tasks = it.tasks,
                    recent = it.recent,
                    notifyPrefs = it.notifyPrefs,
                    showCitations = it.showCitations,
                )
            }
        }
    }

    /* ── 数据加载 ── */
    fun refreshAll() {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            _ui.update { it.copy(kbsLoading = true, kbsError = null) }
            try {
                val kbs = Api.listKbs(_ui.value.serverUrl, s.token)
                _ui.update { it.copy(kbs = kbs, kbsLoading = false) }
            } catch (e: Exception) {
                _ui.update { it.copy(kbsLoading = false, kbsError = e.message ?: "知识库加载失败") }
            }
            runCatching { Api.me(_ui.value.serverUrl, s.token) }.onSuccess { me ->
                val updated = Session(s.token, me)
                prefs.saveSession(updated)
                _ui.update { it.copy(session = updated) }
            }
            loadDocs()
            loadOrgAndMembers()
            loadConversations()
        }
    }

    fun loadDocs() {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            _ui.update { it.copy(docsLoading = true) }
            try {
                val page = Api.listDocuments(_ui.value.serverUrl, s.token, null, 60)
                _ui.update { it.copy(docs = page, docsLoading = false) }
            } catch (_: Exception) {
                _ui.update { it.copy(docsLoading = false) }
            }
        }
    }

    fun loadKbDocs(kbId: Int) {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            runCatching { Api.listDocuments(_ui.value.serverUrl, s.token, kbId, 60) }
                .onSuccess { list -> _ui.update { it.copy(kbDocs = it.kbDocs + (kbId to list)) } }
        }
    }

    fun loadChunks(docId: Int) {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            runCatching { Api.listChunks(_ui.value.serverUrl, s.token, docId) }
                .onSuccess { list -> _ui.update { it.copy(chunks = it.chunks + (docId to list)) } }
        }
    }

    fun loadOrgAndMembers() {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            runCatching { Api.getOrg(_ui.value.serverUrl, s.token, s.user.org_id) }
                .onSuccess { org -> _ui.update { it.copy(org = org) } }
            runCatching { Api.listUsers(_ui.value.serverUrl, s.token) }
                .onSuccess { list -> _ui.update { it.copy(members = list) } }
        }
    }

    fun loadConversations() {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            runCatching { Api.listConversations(_ui.value.serverUrl, s.token) }
                .onSuccess { list -> _ui.update { it.copy(conversations = list) } }
        }
    }

    fun loadConversation(id: Int) {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            runCatching { Api.listMessages(_ui.value.serverUrl, s.token, id) }
                .onSuccess { list -> _ui.update { it.copy(messages = list, currentConversationId = id, lastNotice = null) } }
                .onFailure { _ui.update { it.copy(askError = "会话加载失败：${it.askError ?: "请稍后重试"}") } }
        }
    }

    fun newChat() = _ui.update { it.copy(messages = emptyList(), currentConversationId = null, lastNotice = null, askError = null) }

    fun ask(question: String, kbId: Int? = null, documentId: Int? = null) {
        val q = question.trim()
        val s = _ui.value.session ?: return
        if (q.isEmpty() || _ui.value.asking) return
        viewModelScope.launch {
            _ui.update {
                it.copy(
                    asking = true,
                    askError = null,
                    lastNotice = null,
                    messages = it.messages + ChatMessage(id = -(System.currentTimeMillis() % 1_000_000_000).toInt(), role = "user", content = q),
                )
            }
            try {
                val res = Api.ask(
                    _ui.value.serverUrl,
                    s.token,
                    q,
                    kbId,
                    _ui.value.currentConversationId,
                    documentId,
                )
                val answer = ChatMessage(id = res.message_id, role = "assistant", content = res.answer, citations = res.citations)
                _ui.update {
                    it.copy(
                        asking = false,
                        currentConversationId = res.conversation_id,
                        messages = it.messages + answer,
                        lastNotice = res.notice?.takeIf { n -> n.isNotBlank() } ?: if (res.refused) "未在知识库中找到可靠依据" else null,
                    )
                }
                loadConversations()
            } catch (e: Exception) {
                _ui.update { it.copy(asking = false, askError = e.message ?: "提问失败，请稍后重试") }
            }
        }
    }

    fun feedback(messageId: Int, rating: String) {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            runCatching { Api.sendFeedback(_ui.value.serverUrl, s.token, messageId, rating) }
                .onSuccess { toast(if (rating == "up") "感谢反馈" else "已记录反馈，我们会继续改进") }
                .onFailure { toast(it.message ?: "反馈失败") }
        }
    }

    fun changePassword(newPassword: String, onDone: (String?) -> Unit) {
        val s = _ui.value.session ?: return
        viewModelScope.launch {
            try {
                Api.changePassword(_ui.value.serverUrl, s.token, s.user.id, newPassword)
                toast("密码已更新")
                onDone(null)
            } catch (e: Exception) {
                onDone(e.message ?: "修改失败")
            }
        }
    }

    /* ── 本地数据：任务 / 最近访问 / 偏好 ── */
    fun addTask(title: String, note: String, due: String) {
        val t = TaskItem(
            id = UUID.randomUUID().toString(),
            title = title.trim(),
            note = note.trim(),
            due = due.trim(),
            status = "todo",
            createdAt = System.currentTimeMillis(),
        )
        val list = listOf(t) + _ui.value.tasks
        _ui.update { it.copy(tasks = list) }
        viewModelScope.launch { prefs.saveTasks(list) }
    }

    fun updateTask(task: TaskItem) {
        val list = _ui.value.tasks.map { if (it.id == task.id) task else it }
        _ui.update { it.copy(tasks = list) }
        viewModelScope.launch { prefs.saveTasks(list) }
    }

    fun deleteTask(id: String) {
        val list = _ui.value.tasks.filterNot { it.id == id }
        _ui.update { it.copy(tasks = list) }
        viewModelScope.launch { prefs.saveTasks(list) }
    }

    fun advanceTask(id: String) {
        val next = mapOf("todo" to "doing", "doing" to "done", "done" to "todo")
        val t = _ui.value.tasks.firstOrNull { it.id == id } ?: return
        updateTask(t.copy(status = next[t.status] ?: "todo"))
    }

    fun recordRecent(doc: DocumentItem, kb: Kb?) {
        val item = RecentDoc(
            docId = doc.id,
            kbId = doc.kb_id,
            name = doc.filename,
            kind = kb?.category ?: doc.file_type.uppercase(),
            viewedAt = System.currentTimeMillis(),
        )
        val list = (listOf(item) + _ui.value.recent.filterNot { it.docId == doc.id }).take(20)
        _ui.update { it.copy(recent = list) }
        viewModelScope.launch { prefs.saveRecent(list) }
    }

    fun setNotify(prefsChange: NotifyPrefs) {
        _ui.update { it.copy(notifyPrefs = prefsChange) }
        viewModelScope.launch { prefs.saveNotify(prefsChange) }
    }

    fun setShowCitations(v: Boolean) {
        _ui.update { it.copy(showCitations = v) }
        viewModelScope.launch { prefs.saveShowCitations(v) }
    }
}

/** 把异常转成用户能看懂的文案 */
fun Throwable.userText(): String = when (this) {
    is ApiException -> message ?: "请求失败"
    else -> message ?: "操作失败"
}
