@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)

package com.enterprisemind.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AssignmentTurnedIn
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.LibraryBooks
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.TaskAlt
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.enterprisemind.app.UiState
import com.enterprisemind.app.data.DocumentItem
import com.enterprisemind.app.data.Kb
import com.enterprisemind.app.data.RecentDoc
import kotlinx.coroutines.launch

@Composable
fun HomeScreen(
    ui: UiState,
    snackbar: SnackbarHostState,
    onOpenKnowledge: () -> Unit,
    onOpenAsk: () -> Unit,
    onOpenTasks: () -> Unit,
    onOpenProfile: () -> Unit,
    onOpenMembers: () -> Unit,
    onOpenRecent: (RecentDoc) -> Unit,
    onOpenDoc: (DocumentItem) -> Unit,
    onOpenKb: (Kb) -> Unit,
    onLogout: () -> Unit,
    onRefresh: () -> Unit,
) {
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    var showNotifications by remember { mutableStateOf(false) }
    val user = ui.user

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(modifier = Modifier.fillMaxWidth(0.82f)) {
                Column(Modifier.padding(horizontal = 20.dp)) {
                    Spacer(Modifier.height(24.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier.size(48.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                        ) {
                            Icon(Icons.Rounded.Person, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer)
                        }
                        Spacer(Modifier.size(12.dp))
                        Column {
                            Text(user?.display_name?.ifBlank { "EnterpriseMind 用户" } ?: "未登录", style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(user?.email ?: "—", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(
                        "${ui.org?.name ?: "企业组织"} · ${roleLabel(user?.roles ?: emptyList())}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(12.dp))
                    EmDivider()
                    Spacer(Modifier.height(12.dp))
                    EmListItem(Icons.Rounded.LibraryBooks, "企业知识库", "浏览知识空间、分类与最新文档", onClick = {
                        scope.launch { drawerState.close() }
                        onOpenKnowledge()
                    })
                    Spacer(Modifier.height(8.dp))
                    EmListItem(Icons.Rounded.AutoAwesome, "AI 智能问答", "带来源引用的企业知识问答", onClick = {
                        scope.launch { drawerState.close() }
                        onOpenAsk()
                    })
                    Spacer(Modifier.height(8.dp))
                    EmListItem(Icons.Rounded.TaskAlt, "任务中心", "查看待办与工作跟进", onClick = {
                        scope.launch { drawerState.close() }
                        onOpenTasks()
                    })
                    Spacer(Modifier.height(8.dp))
                    EmListItem(Icons.Rounded.Person, "个人中心", "账号、偏好与外观设置", onClick = {
                        scope.launch { drawerState.close() }
                        onOpenProfile()
                    })
                    Spacer(Modifier.height(8.dp))
                    EmListItem(Icons.Rounded.Refresh, "刷新数据", "重新加载知识库与文档", onClick = {
                        scope.launch { drawerState.close() }
                        onRefresh()
                    })
                    Spacer(Modifier.height(24.dp))
                    Text("服务器：${ui.serverUrl}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        },
    ) {
        EmScreen(
            title = "EnterpriseMind",
            actions = {
                IconButton(onClick = { showNotifications = true }) {
                    Icon(Icons.Rounded.Notifications, contentDescription = "消息通知")
                }
            },
            snackbarHost = { SnackbarHost(snackbar) },
            leading = {
                IconButton(onClick = { scope.launch { drawerState.open() } }) {
                    Icon(Icons.Rounded.Menu, contentDescription = "打开菜单")
                }
            },
        ) { padding ->
            val pending = ui.tasks.count { it.status == "todo" }
            val doing = ui.tasks.count { it.status == "doing" }
            val done = ui.tasks.count { it.status == "done" }
            val recentDocs = ui.docs.sortedByDescending { it.updated_at }.take(3)
            val latestKbs = ui.kbs.sortedByDescending { it.updated_at }.take(3)

            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                "${greetingText()}，${user?.display_name?.ifBlank { user.username } ?: ""}",
                                style = MaterialTheme.typography.headlineSmallEmphasized,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                "${ui.org?.name ?: "企业组织"} · ${roleLabel(user?.roles ?: emptyList())}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        IconButton(onClick = onOpenProfile) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier.size(40.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                            ) {
                                Icon(Icons.Rounded.Person, contentDescription = "个人中心", tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(22.dp))
                            }
                        }
                    }
                }

                item {
                    EmSearchEntry(
                        placeholder = "搜索知识、制度、项目文档…",
                        onClick = onOpenKnowledge,
                        trailingIcon = Icons.Rounded.Tune,
                        onTrailingClick = onOpenKnowledge,
                    )
                }

                item { EmSectionLabel("快捷功能") }
                item {
                    EmConnectedList(count = 2) { index ->
                        if (index == 0) {
                            EmListItem(
                                icon = Icons.Rounded.LibraryBooks,
                                title = "企业知识库",
                                supporting = "查找制度、流程与业务资料",
                                shape = connectedShape(0, 2),
                                onClick = onOpenKnowledge,
                            )
                        } else {
                            EmListItem(
                                icon = Icons.Rounded.TaskAlt,
                                title = "我的任务",
                                supporting = "查看待办与工作跟进",
                                shape = connectedShape(1, 2),
                                onClick = onOpenTasks,
                            )
                        }
                    }
                }

                item {
                    EmCard(
                        title = "AI 知识助手",
                        body = "基于企业知识库，快速获取可信答案与出处。",
                        container = MaterialTheme.colorScheme.primaryContainer,
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                        leadingIcon = Icons.Rounded.AutoAwesome,
                        onClick = onOpenAsk,
                    )
                }

                item {
                    EmCard(
                        title = "本周工作概览",
                        body = "待处理 $pending 项 · 进行中 $doing 项 · 已完成 $done 项",
                        container = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        leadingIcon = Icons.Rounded.CheckCircle,
                        onClick = onOpenTasks,
                    )
                }

                if (ui.tasks.any { it.status != "done" }) {
                    item {
                        val shown = ui.tasks.filter { it.status != "done" }.take(3)
                        EmConnectedList(count = shown.size) { index ->
                            val t = shown[index]
                            EmListItem(
                                icon = Icons.Rounded.AssignmentTurnedIn,
                                title = t.title,
                                supporting = listOf(t.note.ifBlank { "工作待办" }, t.due.ifBlank { "无截止时间" }).joinToString(" · "),
                                shape = connectedShape(index, shown.size),
                                onClick = onOpenTasks,
                            )
                        }
                    }
                }

                item { EmSectionLabel("最近访问") }
                if (ui.recent.isEmpty()) {
                    item {
                        Text(
                            "还没有最近访问的文档。在「知识库」中打开文档后会显示在这里。",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                } else {
                    item {
                        val shown = ui.recent.take(3)
                        EmConnectedList(count = shown.size) { index ->
                            val r = shown[index]
                            EmListItem(
                                icon = Icons.Rounded.Description,
                                title = r.name,
                                supporting = "${r.kind.ifBlank { "文档" }} · ${fmtEpoch(r.viewedAt)}",
                                shape = connectedShape(index, shown.size),
                                onClick = { onOpenRecent(r) },
                            )
                        }
                    }
                }

                item { EmSectionLabel("最近更新的知识库") }
                if (ui.kbs.isEmpty()) {
                    item {
                        Text(
                            if (ui.kbsError != null) "知识库加载失败：${ui.kbsError}，可下拉刷新重试。" else "暂无知识库，请联系组织管理员创建或同步。",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                } else {
                    item {
                        EmConnectedList(count = latestKbs.size) { index ->
                            val kb = latestKbs[index]
                            EmListItem(
                                icon = Icons.Rounded.LibraryBooks,
                                title = kb.name,
                                supporting = "${kb.category.ifBlank { "知识库" }} · ${kb.document_count} 篇文档",
                                shape = connectedShape(index, latestKbs.size),
                                onClick = { onOpenKb(kb) },
                            )
                        }
                    }
                }
            }
        }
    }

    if (showNotifications) {
        ModalBottomSheet(
            onDismissRequest = { showNotifications = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = false),
        ) {
            NotificationSheet(ui, onClose = { showNotifications = false })
        }
    }
}

@Composable
private fun NotificationSheet(ui: UiState, onClose: () -> Unit) {
    val items = buildList {
        if (ui.notifyPrefs.system) {
            add(Triple("系统消息", "已连接 ${ui.org?.name ?: "企业组织"}，知识库 ${ui.kbs.size} 个", Icons.Rounded.Notifications))
        }
        if (ui.notifyPrefs.kbUpdate) {
            ui.kbs.sortedByDescending { it.updated_at }.take(2).forEach { kb ->
                add(Triple("知识库更新", "「${kb.name}」共 ${kb.document_count} 篇文档 · 更新于 ${fmtDateTime(kb.updated_at)}", Icons.Rounded.LibraryBooks))
            }
        }
        if (ui.notifyPrefs.taskRemind) {
            ui.tasks.filter { it.status != "done" }.take(3).forEach { t ->
                add(Triple("任务提醒", "${t.title} · ${t.due.ifBlank { "暂无截止时间" }}", Icons.Rounded.AssignmentTurnedIn))
            }
        }
    }
    Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 28.dp)) {
        Text("消息中心", style = MaterialTheme.typography.titleLargeEmphasized, modifier = Modifier.padding(bottom = 8.dp))
        if (items.isEmpty()) {
            EmEmptyState(Icons.Rounded.Notifications, "暂无消息", "开启通知后，系统消息、知识库更新与任务提醒会显示在这里。")
        } else {
            EmConnectedList(count = items.size) { i ->
                val (title, body, icon) = items[i]
                EmListItem(icon = icon, title = title, supporting = body, shape = connectedShape(i, items.size), showChevron = false)
            }
        }
        Spacer(Modifier.height(12.dp))
        OutlinedButton(onClick = onClose, modifier = Modifier.fillMaxWidth().height(48.dp)) { Text("关闭") }
    }
}
