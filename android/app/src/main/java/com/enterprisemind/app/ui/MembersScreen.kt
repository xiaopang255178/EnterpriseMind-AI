@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)

package com.enterprisemind.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.enterprisemind.app.UiState

@Composable
fun MembersScreen(ui: UiState, snackbar: SnackbarHostState, onBack: () -> Unit, onRefresh: () -> Unit) {
    LaunchedEffect(Unit) { onRefresh() }
    EmScreen(title = "组织成员", onBack = onBack, snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Text(
                    "${ui.org?.name ?: "企业组织"} · 共 ${ui.members.size} 位成员",
                    style = MaterialTheme.typography.titleMediumEmphasized,
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
            item {
                Text(
                    if (ui.org?.allow_member_add == false) "该组织未开放添加成员，如需新增成员请联系平台管理员。"
                    else "如需新增成员，请联系组织所有者或管理员在桌面端 / Web 端「成员管理」中添加。",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            itemsIndexed(ui.members, key = { _, m -> m.id }) { index, m ->
                EmListItem(
                    icon = Icons.Rounded.Person,
                    title = (m.display_name.ifBlank { m.username }) + if (m.id == ui.user?.id) "（我）" else "",
                    supporting = dotJoin(m.email, roleLabel(m.roles), if (m.status == "active") "正常" else "已停用"),
                    shape = connectedShape(index, ui.members.size),
                    showChevron = false,
                )
            }
        }
    }
}
