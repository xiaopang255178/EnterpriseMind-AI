package com.enterprisemind.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import com.enterprisemind.app.ui.AppRoot

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val version = runCatching { packageManager.getPackageInfo(packageName, 0).versionName ?: "1.0.0" }.getOrDefault("1.0.0")
        setContent {
            val vm: AppViewModel = viewModel()
            AppRoot(vm, version)
        }
    }
}
