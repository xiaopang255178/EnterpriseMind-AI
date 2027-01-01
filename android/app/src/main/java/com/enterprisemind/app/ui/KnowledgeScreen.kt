@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)

package com.enterprisemind.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Article
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.FilterList
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.enterprisemind.app.UiState
import com.enterprisemind.app.data.DocumentItem
import com.enterprisemind.app.data.Kb

private val DEFAULT_CATEGORIES = listOf("制度规范", "业务流程", "项目资料")

fun kbCategories(kbs: List<Kb>): List<String> {
    val fromData = kbs.map { it.category.trim() }.filter { it.isNotEmpty() }.distinct()
    return if (fromData.isEmpty()) DEFAULT_CATEGORIES else fromData
}

fun dotJoin(vararg parts: String?): String = parts.filter { !it.isNullOrBlank() }.joinToString(" · ")

@Composable
fun KnowledgeScreen(
    ui: UiState,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    onOpenKb: (Kb) -> Unit,
    onOpenDoc: (DocumentItem) -> Unit,
    onRefresh: () -> Unit,
) {
    var query by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf("全部") }
    var onlyWithDocs by rememberSaveable { mutableStateOf(false) }
    var menuOpen by remember { mutableStateOf(false) }

    val categories = remember(ui.kbs) { listOf("全部") + kbCategories(ui.kbs) }
    val selectedTab = categories.indexOf(category).coerceAtLeast(0)

    val filteredKbs = ui.kbs.filter { kb ->
        val q = query.trim().lowercase()
        val qOk = q.isEmpty() || kb.name.lowercase().contains(q) || kb.description.lowercase().contains(q) || kb.category.lowercase().contains(q)
        val catOk = category == "全部" || kb.category.trim() == category
        val docOk = !onlyWithDocs || kb.document_count > 0
        qOk && catOk && docOk
    }
    val filteredDocs = ui.docs.filter { d ->
        val q = query.trim().lowercase()
        val qOk = q.isEmpty() || d.filename.lowercase().contains(q)
        val catOk = category == "全部" || ui.kbs.firstOrNull { it.id == d.kb_id }?.category?.trim() == category
        qOk && catOk
    }.sortedByDescending { it.updated_at }

    EmScreen(
        title = "企业知识库",
        onBack = onBack,
        actions = {
            IconButton(onClick = { menuOpen = true }) {
                Icon(Icons.Rounded.MoreVert, contentDescription = "更多")
            }
            DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                DropdownMenuItem(text = { Text("刷新知识库") }, leadingIcon = { Icon(Icons.Rounded.Refresh, null) }, onClick = { menuOpen = false; onRefresh() })
                DropdownMenuItem(
                    text = { Text(if (onlyWithDocs) "显示全部知识库" else "仅看有文档的知识库") },
                    leadingIcon = { Icon(Icons.Rounded.FolderOpen, null) },
                    onClick = { menuOpen = false; onlyWithDocs = !onlyWithDocs },
                )
            }
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.padding(horizontal = 16.dp)) {
                EmSearchField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = "搜索文档、制度或关键词",
                    trailingIcon = Icons.Rounded.FilterList,
                    trailingDescription = "切换筛选",
                    onTrailingClick = { onlyWithDocs = !onlyWithDocs },
                )
            }
            Spacer(Modifier.height(8.dp))
            PrimaryTabRow(selectedTabIndex = selectedTab, containerColor = MaterialTheme.colorScheme.surface) {
                categories.forEachIndexed { index, title ->
                    Tab(
                        selected = index == selectedTab,
                        onClick = { category = title },
                        text = { Text(title, style = MaterialTheme.typography.titleSmall, maxLines = 1) },
                    )
                }
            }

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    EmCard(
                        title = "企业知识空间",
                        body = "统一检索企业文档，查看权限范围内的最新知识。",
                        container = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        minHeight = 124,
                    )
                }

                if (onlyWithDocs) {
                    item {
                        Text(
                            "已筛选：仅显示有文档的知识库",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }

                if (ui.kbsLoading && ui.kbs.isEmpty()) {
                    item {
                        Text("正在加载知识库…", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }

                if (ui.kbsError != null && ui.kbs.isEmpty()) {
                    item {
                        Column {
                            Text("知识库加载失败：${ui.kbsError}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
                            Spacer(Modifier.height(8.dp))
                            TextButton(onClick = onRefresh) { Text("重试") }
                        }
                    }
                }

                if (filteredDocs.isNotEmpty()) {
                    item { EmSectionLabel("最近更新") }
                    item {
                        val shown = filteredDocs.take(5)
                        EmConnectedList(count = shown.size) { index ->
                            val d = shown[index]
                            EmListItem(
                                icon = Icons.Rounded.Description,
                                title = d.filename,
                                supporting = dotJoin(d.file_type.uppercase(), docStatusLabel(d.status), fmtDateTime(d.updated_at)),
                                shape = connectedShape(index, shown.size),
                                onClick = { onOpenDoc(d) },
                            )
                        }
                    }
                }

                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        EmSectionLabel(if (category == "全部") "全部知识库" else category)
                        Spacer(Modifier.weight(1f))
                        Text("${filteredKbs.size} 个", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }

                if (filteredKbs.isEmpty() && !ui.kbsLoading) {
                    item {
                        EmEmptyState(
                            icon = Icons.Rounded.Search,
                            title = if (ui.kbs.isEmpty()) "暂无知识库" else "没有找到匹配的知识库",
                            description = if (ui.kbs.isEmpty()) "组织管理员创建或同步知识库后会显示在这里。" else "换一个关键词或分类再试试。",
                            action = if (ui.kbs.isEmpty()) {
                                { TextButton(onClick = onRefresh) { Text("刷新") } }
                            } else null,
                        )
                    }
                } else {
                    items(filteredKbs, key = { it.id }) { kb ->
                        Column {
                            EmCard(
                                title = kb.name,
                                body = dotJoin(kb.category.ifBlank { "知识库" }, "${kb.document_count} 篇文档", kb.description.ifBlank { null }),
                                leadingIcon = Icons.Rounded.LibraryBooks,
                                container = MaterialTheme.colorScheme.surfaceContainerHighest,
                                onClick = { onOpenKb(kb) },
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun KbDetailScreen(
    ui: UiState,
    kbId: Int,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    onOpenDoc: (DocumentItem) -> Unit,
    onAskKb: (Kb) -> Unit,
    onLoadDocs: () -> Unit,
) {
    val kb = ui.kbs.firstOrNull { it.id == kbId }
    val docs = ui.kbDocs[kbId]
    LaunchedEffect(kbId) { onLoadDocs() }

    EmScreen(
        title = kb?.name ?: "知识库",
        onBack = onBack,
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        val list = docs ?: emptyList()
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                EmCard(
                    title = kb?.category?.ifBlank { "知识库" } ?: "知识库",
                    body = kb?.description?.ifBlank { "暂无描述" } ?: "暂无描述",
                    container = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                    leadingIcon = Icons.Rounded.LibraryBooks,
                )
            }
            item {
                Text(
                    "共 ${kb?.document_count ?: list.size} 篇文档 · 成员 ${kb?.member_count ?: 0} 人 · 更新于 ${fmtDateTime(kb?.updated_at)}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            item {
                TextButton(onClick = { kb?.let(onAskKb) }, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Rounded.AutoAwesome, contentDescription = null)
                    Spacer(Modifier.height(0.dp))
                    Text("  在该知识库范围内提问")
                }
            }
            item { EmSectionLabel("文档（${list.size}）") }
            if (docs == null) {
                item { Text("正在加载文档…", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            } else if (list.isEmpty()) {
                item {
                    EmEmptyState(Icons.Rounded.Description, "暂无文档", "该知识库下还没有可访问的文档。")
                }
            } else {
                items(list, key = { it.id }) { doc ->
                    EmListItem(
                        icon = Icons.Rounded.Description,
                        title = doc.filename,
                        supporting = dotJoin(doc.file_type.uppercase(), fmtSize(doc.file_size), docStatusLabel(doc.status), fmtDateTime(doc.updated_at)),
                        onClick = { onOpenDoc(doc) },
                    )
                }
            }
        }
    }
}

@Composable
fun DocDetailScreen(
    ui: UiState,
    docId: Int,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    onLoadChunks: () -> Unit,
    onAskDoc: (DocumentItem) -> Unit,
) {
    val doc = ui.docs.firstOrNull { it.id == docId } ?: ui.kbDocs.values.flatten().firstOrNull { it.id == docId }
    val kb = ui.kbs.firstOrNull { it.id == doc?.kb_id }
    val chunks = ui.chunks[docId]
    LaunchedEffect(docId) { onLoadChunks() }

    EmScreen(
        title = doc?.filename ?: "文档详情",
        onBack = onBack,
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (doc == null) {
                item { EmEmptyState(Icons.Rounded.Description, "文档不存在", "该文档可能已被删除或无权访问。") }
            } else {
                item {
                    EmCard(
                        title = doc.filename,
                        body = dotJoin(fileExt(doc.filename).ifBlank { doc.file_type.uppercase() }, fmtSize(doc.file_size), docStatusLabel(doc.status)),
                        container = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        leadingIcon = Icons.Rounded.Article,
                    )
                }
                item {
                    Text(
                        "所属知识库：${kb?.name ?: "—"}（${kb?.category?.ifBlank { "知识库" } ?: "知识库"}）",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        "更新于 ${fmtDateTime(doc.updated_at)} · 版本 v${doc.version}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (doc.error_message.isNotBlank()) {
                    item { Text("处理错误：${doc.error_message}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error) }
                }
                item {
                    TextButton(onClick = { onAskDoc(doc) }, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Rounded.AutoAwesome, contentDescription = null)
                        Text("  针对这篇文档提问")
                    }
                }
                item { EmSectionLabel("文档内容片段") }
                if (chunks == null) {
                    item { Text("正在加载文档片段…", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                } else if (chunks.isEmpty()) {
                    item {
                        EmEmptyState(Icons.Rounded.Article, "暂无内容片段", "文档可能仍在处理中，或尚未生成可检索的片段。")
                    }
                } else {
                    items(chunks.sortedBy { it.chunk_index }) { chunk ->
                        Column(Modifier.fillMaxWidth().padding(bottom = 4.dp)) {
                            Text(
                                "片段 ${chunk.chunk_index + 1}",
                                style = MaterialTheme.typography.labelLargeEmphasized,
                                color = MaterialTheme.colorScheme.primary,
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                chunk.content,
                                style = MaterialTheme.typography.bodyLarge,
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                        }
                    }
                }
            }
        }
    }
}
