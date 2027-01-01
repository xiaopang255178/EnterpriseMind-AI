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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Domain
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.enterprisemind.app.UiState
import com.enterprisemind.app.data.NotifyPrefs

private enum class ProfileDialog { ORG, NOTIFY, SECURITY, AI, THEME, ABOUT, LOGOUT }

@Composable
fun ProfileScreen(
    ui: UiState,
    snackbar: SnackbarHostState,
    appVersion: String,
    onBack: () -> Unit,
    onOpenMembers: () -> Unit,
    onSetTheme: (String) -> Unit,
    onSetNotify: (NotifyPrefs) -> Unit,
    onSetShowCitations: (Boolean) -> Unit,
    onChangePassword: (String, (String?) -> Unit) -> Unit,
    onLogout: () -> Unit,
) {
    var dialog by remember { mutableStateOf<ProfileDialog?>(null) }
    val user = ui.user
    val orgName = ui.org?.name ?: "企业组织"
    val roleText = roleLabel(user?.roles ?: emptyList())

    val rows: List<Triple<androidx.compose.ui.graphics.vector.ImageVector, String, String>> = listOf(
        Triple(Icons.Rounded.Domain, "组织与角色", "$orgName · $roleText"),
        Triple(Icons.Rounded.Notifications, "消息通知", "系统消息、知识库更新与任务提醒"),
        Triple(Icons.Rounded.Shield, "账号与安全", "登录账号、密码修改与账号状态"),
        Triple(Icons.Rounded.Tune, "AI 使用偏好", "引用来源展示与数据权限说明"),
        Triple(Icons.Rounded.Palette, "外观设置", "浅色、深色与跟随系统"),
        Triple(Icons.Rounded.Info, "关于 EnterpriseMind AI", "版本信息、服务协议与隐私政策"),
    )

    EmScreen(
        title = "个人中心",
        onBack = onBack,
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                EmCard(
                    title = user?.display_name?.ifBlank { user.username.ifBlank { "企业用户" } } ?: "未登录",
                    body = "员工账号 · ${roleLabel(user?.roles ?: emptyList())}\n${user?.email ?: "—"}",
                    container = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    leadingIcon = Icons.Rounded.AccountCircle,
                    minHeight = 132,
                )
            }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    rows.forEachIndexed { index, (icon, title, sub) ->
                        EmListItem(
                            icon = icon,
                            title = title,
                            supporting = sub,
                            shape = connectedShape(index, rows.size),
                            onClick = {
                                dialog = when (index) {
                                    0 -> ProfileDialog.ORG
                                    1 -> ProfileDialog.NOTIFY
                                    2 -> ProfileDialog.SECURITY
                                    3 -> ProfileDialog.AI
                                    4 -> ProfileDialog.THEME
                                    else -> ProfileDialog.ABOUT
                                }
                            },
                        )
                    }
                }
            }
            item {
                Text(
                    "让企业知识，随时为工作所用",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 8.dp),
                )
            }
            item {
                OutlinedButton(
                    onClick = { dialog = ProfileDialog.LOGOUT },
                    shape = RoundedCornerShape(28.dp),
                    modifier = Modifier.fillMaxWidth().height(56.dp),
                ) {
                    Icon(Icons.Rounded.Logout, contentDescription = null, modifier = Modifier.padding(end = 8.dp))
                    Text("退出登录")
                }
            }
        }
    }

    when (dialog) {
        ProfileDialog.ORG -> AlertDialog(
            onDismissRequest = { dialog = null },
            shape = RoundedCornerShape(28.dp),
            title = { Text("组织与角色", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    InfoLine("所属组织", orgName)
                    InfoLine("组织标识", ui.org?.slug ?: "—")
                    InfoLine("我的角色", roleText)
                    InfoLine("组织成员", "${ui.members.size} 人")
                    InfoLine("允许添加成员", if (ui.org?.allow_member_add == true) "已开启（由组织所有者/管理员添加）" else "已关闭（请联系平台管理员）")
                }
            },
            confirmButton = { Button(onClick = { dialog = null; onOpenMembers() }) { Text("查看成员") } },
            dismissButton = { TextButton(onClick = { dialog = null }) { Text("关闭") } },
        )

        ProfileDialog.NOTIFY -> AlertDialog(
            onDismissRequest = { dialog = null },
            shape = RoundedCornerShape(28.dp),
            title = { Text("消息通知", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SwitchRow("系统消息", "登录后的组织与连接状态提醒", ui.notifyPrefs.system) { onSetNotify(ui.notifyPrefs.copy(system = it)) }
                    SwitchRow("知识库更新", "知识库最近更新时间与文档变化", ui.notifyPrefs.kbUpdate) { onSetNotify(ui.notifyPrefs.copy(kbUpdate = it)) }
                    SwitchRow("任务提醒", "待处理任务的截止时间提醒", ui.notifyPrefs.taskRemind) { onSetNotify(ui.notifyPrefs.copy(taskRemind = it)) }
                    Text("通知偏好保存在本设备，在首页右上角的消息中心中生效。", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            },
            confirmButton = { Button(onClick = { dialog = null }) { Text("完成") } },
        )

        ProfileDialog.SECURITY -> SecurityDialog(
            email = user?.email ?: "—",
            status = user?.status ?: "active",
            onDismiss = { dialog = null },
            onChangePassword = { pwd, cb -> onChangePassword(pwd, cb) },
        )

        ProfileDialog.AI -> AlertDialog(
            onDismissRequest = { dialog = null },
            shape = RoundedCornerShape(28.dp),
            title = { Text("AI 使用偏好", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SwitchRow("在回答下方显示引用来源", "显示来源文档与匹配片段，点击可查看文档详情", ui.showCitations) { onSetShowCitations(it) }
                    Text(
                        "数据权限说明：AI 助手只会检索你所在组织且你有权访问的知识库；回答由企业名下或平台配置的模型生成，问题与命中的知识片段会发送给该模型服务用于生成回答。",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            },
            confirmButton = { Button(onClick = { dialog = null }) { Text("完成") } },
        )

        ProfileDialog.THEME -> AlertDialog(
            onDismissRequest = { dialog = null },
            shape = RoundedCornerShape(28.dp),
            title = { Text("外观设置", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    val options = listOf("system" to "跟随系统", "light" to "浅色", "dark" to "深色")
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        options.forEach { (value, label) ->
                            FilterChip(selected = ui.themeMode == value, onClick = { onSetTheme(value) }, label = { Text(label) })
                        }
                    }
                    Text("主题会立即生效并保存在本设备。", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            },
            confirmButton = { Button(onClick = { dialog = null }) { Text("完成") } },
        )

        ProfileDialog.ABOUT -> AlertDialog(
            onDismissRequest = { dialog = null },
            shape = RoundedCornerShape(28.dp),
            title = { Text("关于 EnterpriseMind AI", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    InfoLine("应用名称", "EnterpriseMind AI 移动端")
                    InfoLine("版本", "v$appVersion")
                    InfoLine("服务器", ui.serverUrl)
                    Text(
                        "服务协议与隐私政策：本应用仅访问你所在组织授权的知识库与文档；登录凭据与本地任务、最近访问记录仅保存在本设备，可随时退出登录清除登录态。",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            },
            confirmButton = { Button(onClick = { dialog = null }) { Text("关闭") } },
        )

        ProfileDialog.LOGOUT -> AlertDialog(
            onDismissRequest = { dialog = null },
            shape = RoundedCornerShape(28.dp),
            title = { Text("退出登录？", style = MaterialTheme.typography.headlineSmallEmphasized) },
            text = { Text("退出后需要重新输入邮箱和密码登录；本地任务与最近访问记录会保留在本设备。") },
            confirmButton = {
                Button(onClick = { dialog = null; onLogout() }) { Text("退出登录") }
            },
            dismissButton = { TextButton(onClick = { dialog = null }) { Text("取消") } },
        )

        null -> Unit
    }
}

@Composable
private fun InfoLine(key: String, value: String) {
    Row(verticalAlignment = Alignment.Top) {
        Text(key, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(end = 12.dp))
        Text(value, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurface, modifier = Modifier.weight(1f))
    }
}

@Composable
private fun SwitchRow(title: String, sub: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
private fun SecurityDialog(
    email: String,
    status: String,
    onDismiss: () -> Unit,
    onChangePassword: (String, (String?) -> Unit) -> Unit,
) {
    var pwd by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var done by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(28.dp),
        title = { Text("账号与安全", style = MaterialTheme.typography.headlineSmallEmphasized) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                InfoLine("登录邮箱", email)
                InfoLine("账号状态", if (status == "active") "正常" else "已停用")
                Spacer(Modifier.height(4.dp))
                Text("修改密码", style = MaterialTheme.typography.titleSmallEmphasized)
                OutlinedTextField(
                    value = pwd,
                    onValueChange = { pwd = it; error = "" },
                    label = { Text("新密码（至少 8 位）") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = confirm,
                    onValueChange = { confirm = it; error = "" },
                    label = { Text("确认新密码") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (error.isNotBlank()) Text(error, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
                if (done) Text("密码已更新，下次登录请使用新密码。", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)
            }
        },
        confirmButton = {
            Button(
                enabled = !busy,
                onClick = {
                    if (pwd.length < 8) {
                        error = "新密码至少 8 位字符"
                    } else if (pwd != confirm) {
                        error = "两次输入的密码不一致"
                    } else {
                        busy = true
                        onChangePassword(pwd) { err ->
                            busy = false
                            if (err == null) {
                                done = true
                                pwd = ""
                                confirm = ""
                                error = ""
                            } else {
                                error = err
                            }
                        }
                    }
                },
            ) { Text(if (busy) "提交中…" else "更新密码") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("关闭") } },
    )
}
