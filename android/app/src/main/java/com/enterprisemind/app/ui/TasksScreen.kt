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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.TaskAlt
import androidx.compose.material.icons.rounded.Timelapse
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.enterprisemind.app.UiState
import com.enterprisemind.app.data.TaskItem

private val STATUS_TABS = listOf("todo" to "待处理", "doing" to "进行中", "done" to "已完成")

@Composable
fun TasksScreen(
    ui: UiState,
    snackbar: SnackbarHostState,
    onBack: () -> Unit,
    onAdd: (String, String, String) -> Unit,
    onUpdate: (TaskItem) -> Unit,
    onDelete: (String) -> Unit,
    onAdvance: (String) -> Unit,
) {
    var tab by rememberSaveable { mutableStateOf(0) }
    var dialogOpen by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<TaskItem?>(null) }
    var deleteTarget by remember { mutableStateOf<TaskItem?>(null) }
    var title by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var due by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }

    val todo = ui.tasks.count { it.status == "todo" }
    val doing = ui.tasks.count { it.status == "doing" }
    val done = ui.tasks.count { it.status == "done" }
    val current = STATUS_TABS[tab].first
    val list = ui.tasks.filter { it.status == current }.sortedByDescending { it.createdAt }

    val openAdd = {
        editing = null
        title = ""
        note = ""
        due = ""
        error = ""
        dialogOpen = true
    }
    val openEdit = { t: TaskItem ->
        editing = t
        title = t.title
        note = t.note
        due = t.due
        error = ""
        dialogOpen = true
    }

    EmScreen(
        title = "任务中心",
        onBack = onBack,
        actions = {
            IconButton(onClick = { openAdd() }) { Icon(Icons.Rounded.Add, contentDescription = "添加任务") }
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Text("${greetingText()}，欢迎回来", style = MaterialTheme.typography.headlineSmallEmphasized, color = MaterialTheme.colorScheme.onSurface)
            }
            item {
                EmCard(
                    title = "本周工作概览",
                    body = "待处理 $todo 项 · 进行中 $doing 项 · 已完成 $done 项",
                    container = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    leadingIcon = Icons.Rounded.CheckCircle,
                    minHeight = 132,
                )
            }
            item {
                PrimaryTabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.surface) {
                    STATUS_TABS.forEachIndexed { index, (_, label) ->
                        Tab(
                            selected = index == tab,
                            onClick = { tab = index },
                            text = { Text("$label（${ui.tasks.count { it.status == STATUS_TABS[index].first }}）", style = MaterialTheme.typography.titleSmall) },
                        )
                    }
                }
            }
            item { EmSectionLabel("今天") }

            if (list.isEmpty()) {
                item {
                    EmEmptyState(
                        icon = Icons.Rounded.TaskAlt,
                        title = "没有${STATUS_TABS[tab].second}的任务",
                        description = when (current) {
                            "todo" -> "点击右上角 + 添加待处理任务，或把进行中的任务完成后在这里查看。"
                            "doing" -> "在待处理任务上点「开始」即可标记为进行中。"
                            else -> "完成的任务会归档在这里。"
                        },
                        action = if (current == "todo") {
                            { OutlinedButton(onClick = { openAdd() }, shape = RoundedCornerShape(28.dp)) { Text("添加任务") } }
                        } else null,
                    )
                }
            } else {
                items(list, key = { it.id }) { t ->
                    TaskRow(
                        task = t,
                        onEdit = { openEdit(t) },
                        onAdvance = { onAdvance(t.id) },
                        onDelete = { deleteTarget = t },
                    )
                }
            }
        }
    }

    if (dialogOpen) {
        AlertDialog(
            onDismissRequest = { dialogOpen = false },
            shape = RoundedCornerShape(28.dp),
            title = { Text(if (editing == null) "添加任务" else "编辑任务", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = title, onValueChange = { title = it; error = "" }, label = { Text("任务标题") }, singleLine = true, shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("备注（可选）") }, shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(
                        value = due,
                        onValueChange = { due = it },
                        label = { Text("截止时间（可选）") },
                        placeholder = { Text("例如：今天 17:00 / 明天") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    if (error.isNotBlank()) Text(error, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (title.isBlank()) {
                            error = "请输入任务标题"
                        } else if (editing == null) {
                            onAdd(title, note, due)
                            dialogOpen = false
                        } else {
                            onUpdate(editing!!.copy(title = title.trim(), note = note.trim(), due = due.trim()))
                            dialogOpen = false
                        }
                    },
                ) { Text(if (editing == null) "添加" else "保存") }
            },
            dismissButton = { TextButton(onClick = { dialogOpen = false }) { Text("取消") } },
        )
    }

    deleteTarget?.let { t ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            shape = RoundedCornerShape(28.dp),
            title = { Text("删除任务？", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = { Text("将删除任务「${t.title}」，此操作无法撤销。") },
            confirmButton = {
                Button(onClick = { onDelete(t.id); deleteTarget = null }) { Text("删除") }
            },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("取消") } },
        )
    }
}

@Composable
private fun TaskRow(task: TaskItem, onEdit: () -> Unit, onAdvance: () -> Unit, onDelete: () -> Unit) {
    val icon = when (task.status) {
        "done" -> Icons.Rounded.TaskAlt
        "doing" -> Icons.Rounded.Timelapse
        else -> Icons.Rounded.RadioButtonUnchecked
    }
    val supporting = listOf(task.note.ifBlank { null }, task.due.ifBlank { null }).filterNotNull().joinToString(" · ").ifBlank { "无截止时间" }
    EmListItem(
        icon = icon,
        title = task.title,
        supporting = supporting,
        onClick = onEdit,
        showChevron = false,
        trailing = {
            Row {
                if (task.status != "done") {
                    IconButton(onClick = onAdvance) {
                        Icon(Icons.Rounded.PlayArrow, contentDescription = if (task.status == "todo") "开始处理" else "标记完成", modifier = Modifier.size(22.dp))
                    }
                }
                IconButton(onClick = onDelete) {
                    Icon(Icons.Rounded.Delete, contentDescription = "删除任务", modifier = Modifier.size(22.dp), tint = MaterialTheme.colorScheme.error)
                }
            }
        },
    )
}
