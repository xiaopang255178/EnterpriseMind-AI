@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class)

package com.enterprisemind.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LibraryBooks
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LibraryBooks
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.enterprisemind.app.AppViewModel
import com.enterprisemind.app.UiState
import com.enterprisemind.app.data.DocumentItem
import com.enterprisemind.app.data.Kb
import com.enterprisemind.app.data.RecentDoc
import com.enterprisemind.app.theme.EnterpriseMindTheme
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.core.FiniteAnimationSpec

private data class Tab(val route: String, val label: String, val icon: ImageVector, val iconSelected: ImageVector)

private val TABS = listOf(
    Tab("home", "首页", Icons.Outlined.Home, Icons.Filled.Home),
    Tab("knowledge", "知识库", Icons.Outlined.LibraryBooks, Icons.Filled.LibraryBooks),
    Tab("ask", "AI 助手", Icons.Outlined.AutoAwesome, Icons.Filled.AutoAwesome),
    Tab("tasks", "任务", Icons.Outlined.CheckCircle, Icons.Filled.CheckCircle),
    Tab("profile", "我的", Icons.Outlined.Person, Icons.Filled.Person),
)

@Composable
fun AppRoot(vm: AppViewModel, appVersion: String) {
    val ui by vm.ui.collectAsStateWithLifecycle()
    val dark = when (ui.themeMode) {
        "dark" -> true
        "light" -> false
        else -> isSystemInDarkTheme()
    }
    EnterpriseMindTheme(darkTheme = dark) {
        val snackbar = remember { SnackbarHostState() }
        LaunchedEffect(ui.toast) {
            ui.toast?.let {
                snackbar.showSnackbar(it)
                vm.clearToast()
            }
        }
        when {
            !ui.ready -> Splash()
            ui.session == null -> LoginScreen(ui, onLogin = vm::login, onSaveServer = vm::setServerUrl)
            else -> MainScaffold(vm, ui, snackbar, appVersion)
        }
    }
}

@Composable
private fun Splash() {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        CircularProgressIndicator()
    }
}

@Composable
private fun MainScaffold(vm: AppViewModel, ui: UiState, snackbar: SnackbarHostState, appVersion: String) {
    val nav = rememberNavController()
    val backStack by nav.currentBackStackEntryAsState()
    val route = backStack?.destination?.route
    val showBar = route == null || TABS.any { it.route == route }
    val motion = MaterialTheme.motionScheme
    val spatial: FiniteAnimationSpec<IntOffset> = motion.defaultSpatialSpec()
    val effects: FiniteAnimationSpec<Float> = motion.defaultEffectsSpec()

    var askDoc by remember { mutableStateOf<Pair<Int, String>?>(null) }
    var askKb by remember { mutableStateOf<KbContext?>(null) }

    val goHome = {
        nav.navigate("home") {
            popUpTo("home") { inclusive = true }
            launchSingleTop = true
        }
    }
    val openTab: (String) -> Unit = { target ->
        nav.navigate(target) {
            popUpTo(nav.graph.findStartDestination().id) { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.surface,
        bottomBar = {
            if (showBar) {
                NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer) {
                    TABS.forEach { tab ->
                        val selected = route == tab.route
                        NavigationBarItem(
                            selected = selected,
                            onClick = { openTab(tab.route) },
                            icon = { Icon(if (selected) tab.iconSelected else tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label, style = MaterialTheme.typography.labelMedium) },
                            colors = NavigationBarItemDefaults.colors(
                                indicatorColor = MaterialTheme.colorScheme.secondaryContainer,
                                selectedIconColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                selectedTextColor = MaterialTheme.colorScheme.onSurface,
                                unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
                            ),
                        )
                    }
                }
            }
        },
    ) { padding ->
        NavHost(
            navController = nav,
            startDestination = "home",
            modifier = Modifier.padding(padding),
            enterTransition = { fadeIn(animationSpec = effects) },
            exitTransition = { fadeOut(animationSpec = effects) },
            popEnterTransition = { fadeIn(animationSpec = effects) },
            popExitTransition = { fadeOut(animationSpec = effects) },
        ) {
            composable("home") {
                HomeScreen(
                    ui = ui,
                    snackbar = snackbar,
                    onOpenKnowledge = { openTab("knowledge") },
                    onOpenAsk = { askDoc = null; askKb = null; openTab("ask") },
                    onOpenTasks = { openTab("tasks") },
                    onOpenProfile = { openTab("profile") },
                    onOpenMembers = { nav.navigate("members") { launchSingleTop = true } },
                    onOpenRecent = { r -> nav.navigate("doc/${r.docId}") { launchSingleTop = true } },
                    onOpenDoc = { d -> nav.navigate("doc/${d.id}") { launchSingleTop = true } },
                    onOpenKb = { kb -> nav.navigate("kb/${kb.id}") { launchSingleTop = true } },
                    onLogout = { vm.logout() },
                    onRefresh = { vm.refreshAll() },
                )
            }
            composable("knowledge") {
                KnowledgeScreen(
                    ui = ui,
                    snackbar = snackbar,
                    onBack = goHome,
                    onOpenKb = { kb -> nav.navigate("kb/${kb.id}") { launchSingleTop = true } },
                    onOpenDoc = { d -> nav.navigate("doc/${d.id}") { launchSingleTop = true } },
                    onRefresh = { vm.refreshAll() },
                )
            }
            composable("ask") {
                AskScreen(
                    ui = ui,
                    snackbar = snackbar,
                    docContext = askDoc,
                    kbContext = askKb,
                    onClearContext = { askDoc = null; askKb = null },
                    onAsk = { q, kbId, docId -> vm.ask(q, kbId, docId) },
                    onNewChat = { vm.newChat() },
                    onLoadConversations = { vm.loadConversations() },
                    onLoadConversation = { id -> vm.loadConversation(id) },
                    onFeedback = { id, rating -> vm.feedback(id, rating) },
                    onOpenDocById = { id -> nav.navigate("doc/$id") { launchSingleTop = true } },
                )
            }
            composable("tasks") {
                TasksScreen(
                    ui = ui,
                    snackbar = snackbar,
                    onBack = goHome,
                    onAdd = { t, n, d -> vm.addTask(t, n, d); vm.toast("已添加任务「$t」") },
                    onUpdate = { vm.updateTask(it); vm.toast("任务已更新") },
                    onDelete = { vm.deleteTask(it); vm.toast("任务已删除") },
                    onAdvance = { id -> vm.advanceTask(id) },
                )
            }
            composable("profile") {
                ProfileScreen(
                    ui = ui,
                    snackbar = snackbar,
                    appVersion = appVersion,
                    onBack = goHome,
                    onOpenMembers = { nav.navigate("members") { launchSingleTop = true } },
                    onSetTheme = { vm.setTheme(it) },
                    onSetNotify = { vm.setNotify(it) },
                    onSetShowCitations = { vm.setShowCitations(it) },
                    onChangePassword = { pwd, cb -> vm.changePassword(pwd, cb) },
                    onLogout = { vm.logout() },
                )
            }
            composable(
                "kb/{id}",
                arguments = listOf(navArgument("id") { type = NavType.IntType }),
                enterTransition = { slideInHorizontally(animationSpec = spatial) { it } + fadeIn(animationSpec = effects) },
                popExitTransition = { slideOutHorizontally(animationSpec = spatial) { it } + fadeOut(animationSpec = effects) },
            ) { entry ->
                val kbId = entry.arguments?.getInt("id") ?: 0
                KbDetailScreen(
                    ui = ui,
                    kbId = kbId,
                    snackbar = snackbar,
                    onBack = { nav.popBackStack() },
                    onOpenDoc = { d -> nav.navigate("doc/${d.id}") { launchSingleTop = true } },
                    onAskKb = { kb: Kb -> askDoc = null; askKb = KbContext(kb.id, kb.name); openTab("ask") },
                    onLoadDocs = { vm.loadKbDocs(kbId) },
                )
            }
            composable(
                "doc/{id}",
                arguments = listOf(navArgument("id") { type = NavType.IntType }),
                enterTransition = { slideInHorizontally(animationSpec = spatial) { it } + fadeIn(animationSpec = effects) },
                popExitTransition = { slideOutHorizontally(animationSpec = spatial) { it } + fadeOut(animationSpec = effects) },
            ) { entry ->
                val docId = entry.arguments?.getInt("id") ?: 0
                val doc = ui.docs.firstOrNull { it.id == docId } ?: ui.kbDocs.values.flatten().firstOrNull { it.id == docId }
                LaunchedEffect(docId, doc?.id) {
                    if (doc != null) {
                        vm.recordRecent(doc, ui.kbs.firstOrNull { it.id == doc.kb_id })
                    }
                }
                DocDetailScreen(
                    ui = ui,
                    docId = docId,
                    snackbar = snackbar,
                    onBack = { nav.popBackStack() },
                    onLoadChunks = { vm.loadChunks(docId) },
                    onAskDoc = { d -> askDoc = d.id to d.filename; askKb = null; openTab("ask") },
                )
            }
            composable(
                "members",
                enterTransition = { slideInHorizontally(animationSpec = spatial) { it } + fadeIn(animationSpec = effects) },
                popExitTransition = { slideOutHorizontally(animationSpec = spatial) { it } + fadeOut(animationSpec = effects) },
            ) {
                MembersScreen(
                    ui = ui,
                    snackbar = snackbar,
                    onBack = { nav.popBackStack() },
                    onRefresh = { vm.loadOrgAndMembers() },
                )
            }
        }
    }
}
