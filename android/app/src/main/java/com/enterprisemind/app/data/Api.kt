package com.enterprisemind.app.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets

class ApiException(message: String, val status: Int = 0) : Exception(message)

/* ── JSON 解析辅助 ── */
private fun JSONArray?.toStrList(): List<String> {
    val out = ArrayList<String>()
    if (this != null) for (i in 0 until length()) out.add(optString(i))
    return out
}

private fun JSONObject.toUser(): AuthUser = AuthUser(
    id = optInt("id"),
    org_id = optInt("org_id"),
    email = optString("email"),
    display_name = optString("display_name"),
    username = optString("username"),
    status = optString("status", "active"),
    is_platform_admin = optBoolean("is_platform_admin"),
    roles = optJSONArray("roles").toStrList(),
    permissions = optJSONArray("permissions").toStrList(),
)

private fun JSONObject.toKb(): Kb = Kb(
    id = optInt("id"),
    org_id = optInt("org_id"),
    name = optString("name"),
    description = optString("description"),
    category = optString("category"),
    tags = optJSONArray("tags").toStrList(),
    status = optString("status", "active"),
    created_at = optString("created_at"),
    updated_at = optString("updated_at"),
    document_count = optInt("document_count"),
    member_count = optInt("member_count"),
)

private fun JSONObject.toDoc(): DocumentItem = DocumentItem(
    id = optInt("id"),
    kb_id = optInt("kb_id"),
    filename = optString("filename"),
    file_type = optString("file_type"),
    file_size = optLong("file_size"),
    status = optString("status"),
    error_message = optString("error_message"),
    version = optInt("version", 1),
    created_at = optString("created_at"),
    updated_at = optString("updated_at"),
)

private fun JSONArray?.toCitations(): List<Citation> {
    val out = ArrayList<Citation>()
    if (this != null) for (i in 0 until length()) {
        val c = optJSONObject(i) ?: continue
        out.add(
            Citation(
                index = c.optInt("index"),
                document_id = c.optInt("document_id"),
                source = c.optString("source"),
                snippet = c.optString("snippet"),
            )
        )
    }
    return out
}

private fun JSONObject.toConversation(): Conversation = Conversation(
    id = optInt("id"),
    kb_id = if (isNull("kb_id")) null else optInt("kb_id"),
    title = optString("title"),
    updated_at = optString("updated_at"),
)

private fun JSONObject.toMessage(): ChatMessage = ChatMessage(
    id = optInt("id"),
    role = optString("role", "user"),
    content = optString("content"),
    citations = optJSONArray("citations").toCitations(),
    created_at = optString("created_at"),
)

object Api {
    private suspend fun raw(method: String, url: String, token: String? = null, body: String? = null): Pair<Int, String> =
        withContext(Dispatchers.IO) {
            val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 12_000
                readTimeout = 180_000
                setRequestProperty("Accept", "application/json")
                if (token != null) setRequestProperty("Authorization", "Bearer $token")
                if (body != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                }
            }
            try {
                if (body != null) conn.outputStream.use { it.write(body.toByteArray(StandardCharsets.UTF_8)) }
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.bufferedReader(StandardCharsets.UTF_8)?.use { it.readText() } ?: ""
                code to text
            } catch (e: java.net.SocketTimeoutException) {
                throw ApiException("请求超时，请检查网络后重试")
            } catch (e: Exception) {
                throw ApiException("无法连接服务器：${e.message ?: "网络错误"}")
            } finally {
                conn.disconnect()
            }
        }

    private fun envelope(code: Int, text: String): JSONObject {
        val obj = try {
            JSONObject(text)
        } catch (e: Exception) {
            throw ApiException(if (code in 200..299) "服务器返回格式异常" else "请求失败（HTTP $code）", code)
        }
        if (code !in 200..299 || obj.optInt("code", 0) != 0) {
            throw ApiException(obj.optString("message").ifBlank { "请求失败（HTTP $code）" }, code)
        }
        return obj
    }

    private fun dataObject(code: Int, text: String): JSONObject {
        val obj = envelope(code, text)
        return obj.optJSONObject("data") ?: throw ApiException("服务器返回数据为空")
    }

    private fun dataArray(code: Int, text: String): JSONArray {
        val obj = envelope(code, text)
        return obj.optJSONArray("data") ?: throw ApiException("服务器返回数据为空")
    }

    private fun ok(code: Int, text: String) {
        envelope(code, text)
    }

    suspend fun login(base: String, email: String, password: String): LoginData {
        val body = JSONObject().put("email", email).put("password", password).toString()
        val (code, text) = raw("POST", "$base/api/v1/auth/login", null, body)
        val data = dataObject(code, text)
        val token = data.optJSONObject("token")?.optString("access_token") ?: ""
        val user = data.optJSONObject("user")?.toUser() ?: throw ApiException("登录响应缺少用户信息")
        return LoginData(token, user)
    }

    suspend fun me(base: String, token: String): AuthUser {
        val (code, text) = raw("GET", "$base/api/v1/auth/me", token)
        return dataObject(code, text).toUser()
    }

    suspend fun logout(base: String, token: String) {
        runCatching { raw("POST", "$base/api/v1/auth/logout", token) }
    }

    suspend fun listKbs(base: String, token: String): List<Kb> {
        val (code, text) = raw("GET", "$base/api/v1/knowledge-bases", token)
        val arr = dataArray(code, text)
        val out = ArrayList<Kb>()
        for (i in 0 until arr.length()) out.add(arr.optJSONObject(i)?.toKb() ?: continue)
        return out
    }

    suspend fun listDocuments(base: String, token: String, kbId: Int? = null, pageSize: Int = 60): List<DocumentItem> {
        val q = StringBuilder("$base/api/v1/documents?page=1&page_size=$pageSize")
        if (kbId != null) q.append("&kb_id=$kbId")
        val (code, text) = raw("GET", q.toString(), token)
        val arr = dataObject(code, text).optJSONArray("items") ?: JSONArray()
        val out = ArrayList<DocumentItem>()
        for (i in 0 until arr.length()) out.add(arr.optJSONObject(i)?.toDoc() ?: continue)
        return out
    }

    suspend fun listChunks(base: String, token: String, docId: Int): List<Chunk> {
        val (code, text) = raw("GET", "$base/api/v1/documents/$docId/chunks", token)
        val arr = dataArray(code, text)
        val out = ArrayList<Chunk>()
        for (i in 0 until arr.length()) {
            val c = arr.optJSONObject(i) ?: continue
            out.add(
                Chunk(
                    id = c.optInt("id"),
                    document_id = c.optInt("document_id"),
                    chunk_index = c.optInt("chunk_index"),
                    content = c.optString("content"),
                )
            )
        }
        return out
    }

    suspend fun ask(base: String, token: String, question: String, kbId: Int?, conversationId: Int?, documentId: Int?): AskResult {
        val body = JSONObject().put("question", question)
        if (kbId != null) body.put("kb_id", kbId)
        if (conversationId != null && conversationId > 0) body.put("conversation_id", conversationId)
        if (documentId != null) body.put("document_id", documentId)
        val (code, text) = raw("POST", "$base/api/v1/qa/ask", token, body.toString())
        val d = dataObject(code, text)
        return AskResult(
            answer = d.optString("answer"),
            refused = d.optBoolean("refused"),
            citations = d.optJSONArray("citations").toCitations(),
            conversation_id = d.optInt("conversation_id"),
            message_id = d.optInt("message_id"),
            notice = if (d.isNull("notice")) null else d.optString("notice").ifBlank { null },
        )
    }

    suspend fun listConversations(base: String, token: String): List<Conversation> {
        val (code, text) = raw("GET", "$base/api/v1/qa/conversations", token)
        val arr = dataArray(code, text)
        val out = ArrayList<Conversation>()
        for (i in 0 until arr.length()) out.add(arr.optJSONObject(i)?.toConversation() ?: continue)
        return out
    }

    suspend fun listMessages(base: String, token: String, conversationId: Int): List<ChatMessage> {
        val (code, text) = raw("GET", "$base/api/v1/qa/conversations/$conversationId/messages", token)
        val arr = dataArray(code, text)
        val out = ArrayList<ChatMessage>()
        for (i in 0 until arr.length()) out.add(arr.optJSONObject(i)?.toMessage() ?: continue)
        return out
    }

    suspend fun sendFeedback(base: String, token: String, messageId: Int, rating: String) {
        val body = JSONObject().put("rating", rating).put("comment", "").toString()
        val (code, text) = raw("POST", "$base/api/v1/qa/messages/$messageId/feedback", token, body)
        ok(code, text)
    }

    suspend fun listUsers(base: String, token: String): List<OrgUser> {
        val (code, text) = raw("GET", "$base/api/v1/users", token)
        val arr = dataArray(code, text)
        val out = ArrayList<OrgUser>()
        for (i in 0 until arr.length()) {
            val u = arr.optJSONObject(i) ?: continue
            out.add(
                OrgUser(
                    id = u.optInt("id"),
                    org_id = u.optInt("org_id"),
                    username = u.optString("username"),
                    email = u.optString("email"),
                    display_name = u.optString("display_name"),
                    status = u.optString("status", "active"),
                    roles = u.optJSONArray("roles").toStrList(),
                )
            )
        }
        return out
    }

    suspend fun getOrg(base: String, token: String, orgId: Int): OrgInfo {
        val (code, text) = raw("GET", "$base/api/v1/organizations/$orgId", token)
        val d = dataObject(code, text)
        return OrgInfo(
            id = d.optInt("id"),
            name = d.optString("name"),
            slug = d.optString("slug"),
            status = d.optString("status", "active"),
            allow_member_add = d.optBoolean("allow_member_add", true),
        )
    }

    suspend fun changePassword(base: String, token: String, userId: Int, password: String) {
        val body = JSONObject().put("password", password).toString()
        val (code, text) = raw("PATCH", "$base/api/v1/users/$userId", token, body)
        ok(code, text)
    }
}
