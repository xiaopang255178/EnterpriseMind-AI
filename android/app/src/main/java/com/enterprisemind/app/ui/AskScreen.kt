@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)

package com.enterprisemind.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.ThumbDown
import androidx.compose.material.icons.rounded.ThumbUp
import androidx.compose.material3.AssistChip
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.enterprisemind.app.UiState
import com.enterprisemind.app.data.ChatMessage
import com.enterprisemind.app.data.Citation
import kotlinx.coroutines.launch

private val SUGGESTIONS = listOf(
    "员工出差报销需要哪些材料？",
    "新员工入职流程是什么？",
    "项目立项需要哪些审批？",
)

@Composable
fun AskScreen(
    ui: UiState,
    snackbar: SnackbarHostState,
    docContext: Pair<Int, String>?,
    kbContext: KbContext?,
    onClearContext: () -> Unit,
    onAsk: (String, Int?, Int?) -> Unit,
    onNewChat: () -> Unit,
    onLoadConversations: () -> Unit,
    onLoadConversation: (Int) -> Unit,
    onFeedback: (Int, String) -> Unit,
    onOpenDocById: (Int) -> Unit,
) {
    var input by rememberSaveable { mutableStateOf("") }
    var scopeKbId by rememberSaveable { mutableStateOf<Int?>(null) }
    var menuOpen by remember { mutableStateOf(false) }
    var historyOpen by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    LaunchedEffect(kbContext?.id) {
        if (kbContext != null) scopeKbId = kbContext.id
    }

    val send = { text: String ->
        val q = text.trim()
        if (q.isNotEmpty() && !ui.asking) {
            onAsk(q, kbContext?.id ?: scopeKbId, docContext?.first)
            input = ""
        }
    }

    LaunchedEffect(ui.messages.size, ui.asking) {
        if (ui.messages.isNotEmpty()) {
            runCatching { listState.animateScrollToItem((ui.messages.size + 2).coerceAtLeast(0)) }
        }
    }

    EmScreen(
        title = "AI 智能问答",
        onBack = { onNewChat(); onClearContext() },
        actions = {
            IconButton(onClick = { menuOpen = true }) {
                Icon(Icons.Rounded.MoreVert, contentDescription = "更多")
            }
            DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                DropdownMenuItem(text = { Text("会话记录") }, leadingIcon = { Icon(Icons.Rounded.History, null) }, onClick = {
                    menuOpen = false
                    onLoadConversations()
                    historyOpen = true
                })
                DropdownMenuItem(text = { Text("新建对话") }, leadingIcon = { Icon(Icons.Rounded.Edit, null) }, onClick = {
                    menuOpen = false
                    onClearContext()
                    onNewChat()
                })
            }
        },
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = {
            Surface(color = MaterialTheme.colorScheme.surfaceContainer) {
                Row(
                    verticalAlignment = Alignment.Bottom,
                    modifier = Modifier
                        .fillMaxWidth()
                        .imePadding()
                        .navigationBarsPadding()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                ) {
                    OutlinedTextField(
                        value = input,
                        onValueChange = { input = it },
                        placeholder = { Text("输入你的问题…", style = MaterialTheme.typography.bodyLarge) },
                        leadingIcon = { Icon(Icons.Rounded.Edit, contentDescription = null) },
                        supportingText = { Text("回答将显示引用来源与相关文档", style = MaterialTheme.typography.bodySmall) },
                        shape = RoundedCornerShape(16.dp),
                        maxLines = 4,
                        modifier = Modifier.weight(1f),
                    )
                    Spacer(Modifier.size(8.dp))
                    FilledIconButton(
                        onClick = { send(input) },
                        enabled = input.isNotBlank() && !ui.asking,
                        modifier = Modifier.size(56.dp),
                    ) {
                        Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = "发送问题")
                    }
                }
            }
        },
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        AssistChip(
                            onClick = { },
                            label = { Text("企业知识库已启用", style = MaterialTheme.typography.labelLarge) },
                            leadingIcon = { Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp)) },
                        )
                        if (ui.messages.isNotEmpty() && ui.currentConversationId != null) {
                            AssistChip(
                                onClick = { onLoadConversations(); historyOpen = true },
                                label = { Text("本次会话已保存", style = MaterialTheme.typography.labelLarge) },
                                leadingIcon = { Icon(Icons.Rounded.History, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            )
                        }
                    }
                }

                if (ui.kbs.isNotEmpty() && ui.messages.isEmpty()) {
                    item {
                        Column {
                            Text("知识范围", style = MaterialTheme.typography.labelLargeEmphasized, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Spacer(Modifier.height(4.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScrollable()) {
                                FilterChip(selected = scopeKbId == null, onClick = { scopeKbId = null }, label = { Text("全部知识库") })
                                ui.kbs.forEach { kb ->
                                    FilterChip(selected = scopeKbId == kb.id, onClick = { scopeKbId = kb.id }, label = { Text(kb.name, maxLines = 1, overflow = TextOverflow.Ellipsis) })
                                }
                            }
                        }
                    }
                }

                if (docContext != null) {
                    item {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.tertiaryContainer,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 4.dp)) {
                                Text(
                                    "仅针对文档：${docContext.second}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onTertiaryContainer,
                                    modifier = Modifier.weight(1f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                IconButton(onClick = onClearContext) {
                                    Icon(Icons.Rounded.Close, contentDescription = "清除文档范围", tint = MaterialTheme.colorScheme.onTertiaryContainer)
                                }
                            }
                        }
                    }
                }

                if (ui.messages.isEmpty() && !ui.asking) {
                    item {
                        EmCard(
                            title = "你好，我是企业知识助手",
                            body = "你可以询问公司制度、业务流程、项目资料等。我会优先依据有权限访问的知识库回答，并提供来源。",
                            container = MaterialTheme.colorScheme.primaryContainer,
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            leadingIcon = Icons.Rounded.AutoAwesome,
                            minHeight = 176,
                        )
                    }
                    item { EmSectionLabel("你可以这样问我") }
                    items(SUGGESTIONS) { s ->
                        OutlinedButton(
                            onClick = { send(s) },
                            shape = RoundedCornerShape(28.dp),
                            modifier = Modifier.fillMaxWidth().height(48.dp),
                        ) {
                            Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.size(8.dp))
                            Text(s, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                } else {
                    itemsIndexed(ui.messages, key = { index, m -> "$index-${m.id}-${m.role}" }) { index, m ->
                        MessageItem(
                            message = m,
                            showCitations = ui.showCitations,
                            isLastAssistant = m.role == "assistant" && index == ui.messages.lastIndex,
                            notice = if (index == ui.messages.lastIndex) ui.lastNotice else null,
                            onFeedback = onFeedback,
                            onOpenDocById = onOpenDocById,
                        )
                    }
                }

                if (ui.asking) {
                    item {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.size(10.dp))
                            Text("正在检索企业知识库并生成回答…", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }

                if (!ui.askError.isNullOrBlank()) {
                    item {
                        Surface(shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.errorContainer, modifier = Modifier.fillMaxWidth()) {
                            Text(
                                "提问失败：${ui.askError}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                modifier = Modifier.padding(14.dp),
                            )
                        }
                    }
                }
            }
        }
    }

    if (historyOpen) {
        ModalBottomSheet(onDismissRequest = { historyOpen = false }, sheetState = rememberModalBottomSheetState()) {
            Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 24.dp)) {
                Text("会话记录", style = MaterialTheme.typography.titleLargeEmphasized)
                Spacer(Modifier.height(8.dp))
                if (ui.conversations.isEmpty()) {
                    EmEmptyState(Icons.Rounded.History, "暂无历史会话", "提问后会自动保存会话，方便之后继续追问。")
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        ui.conversations.take(20).forEachIndexed { index, c ->
                            EmListItem(
                                icon = Icons.Rounded.History,
                                title = c.title.ifBlank { "会话 #${c.id}" },
                                supporting = "更新于 ${fmtDateTime(c.updated_at)}",
                                shape = connectedShape(index, minOf(ui.conversations.size, 20)),
                                onClick = {
                                    historyOpen = false
                                    onLoadConversation(c.id)
                                },
                            )
                        }
                    }
                }
                Spacer(Modifier.height(12.dp))
                OutlinedButton(
                    onClick = {
                        historyOpen = false
                        onClearContext()
                        onNewChat()
                    },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                ) { Text("开始新对话") }
            }
        }
    }
}

data class KbContext(val id: Int, val name: String)

@Composable
private fun MessageItem(
    message: ChatMessage,
    showCitations: Boolean,
    isLastAssistant: Boolean,
    notice: String?,
    onFeedback: (Int, String) -> Unit,
    onOpenDocById: (Int) -> Unit,
) {
    if (message.role == "user") {
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
            Surface(
                shape = RoundedCornerShape(20.dp, 20.dp, 6.dp, 20.dp),
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.widthIn(max = 300.dp),
            ) {
                Text(
                    message.content,
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onPrimary,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                )
            }
        }
        return
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Surface(
            shape = RoundedCornerShape(20.dp, 20.dp, 20.dp, 6.dp),
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(16.dp)) {
                Text(message.content, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)
                if (!notice.isNullOrBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Text("提示：$notice", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (message.id > 0) {
                    Spacer(Modifier.height(8.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("这个回答有帮助吗？", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
                        IconButton(onClick = { onFeedback(message.id, "up") }) { Icon(Icons.Rounded.ThumbUp, contentDescription = "有帮助", modifier = Modifier.size(20.dp)) }
                        IconButton(onClick = { onFeedback(message.id, "down") }) { Icon(Icons.Rounded.ThumbDown, contentDescription = "没帮助", modifier = Modifier.size(20.dp)) }
                    }
                }
            }
        }
        if (showCitations && message.citations.isNotEmpty()) {
            Text("引用来源", style = MaterialTheme.typography.labelLargeEmphasized, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                message.citations.forEachIndexed { i, c ->
                    CitationCard(c, shape = connectedShape(i, message.citations.size)) { onOpenDocById(c.document_id) }
                }
            }
        }
    }
}

@Composable
private fun CitationCard(c: Citation, shape: androidx.compose.ui.graphics.Shape, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        shape = shape,
        color = MaterialTheme.colorScheme.secondaryContainer,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(horizontal = 14.dp, vertical = 10.dp)) {
            Text(
                "[${c.index}] ${c.source.ifBlank { "来源文档" }}",
                style = MaterialTheme.typography.titleSmallEmphasized,
                color = MaterialTheme.colorScheme.onSecondaryContainer,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (c.snippet.isNotBlank()) {
                Spacer(Modifier.height(4.dp))
                Text(
                    c.snippet,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSecondaryContainer,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

/** 让一行 FilterChip 可横向滚动 */
@Composable
private fun Modifier.horizontalScrollable(): Modifier = this.horizontalScroll(androidx.compose.foundation.rememberScrollState())
