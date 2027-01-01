@file:OptIn(ExperimentalMaterial3ExpressiveApi::class)

package com.enterprisemind.app.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.MaterialExpressiveTheme
import androidx.compose.material3.MotionScheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/* ── Material 3 Expressive · Blue 配色（浅色） ── */
private val LightColors = lightColorScheme(
    primary = Color(0xFF0B57D0),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFD3E3FD),
    onPrimaryContainer = Color(0xFF041E49),
    secondary = Color(0xFF5A5C7C),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFDCE2F9),
    onSecondaryContainer = Color(0xFF131C2B),
    tertiary = Color(0xFF7B4E67),
    onTertiary = Color(0xFFFFFFFF),
    tertiaryContainer = Color(0xFFFFD8EE),
    onTertiaryContainer = Color(0xFF2E1125),
    background = Color(0xFFFAF9FD),
    onBackground = Color(0xFF1B1B1F),
    surface = Color(0xFFFAF9FD),
    onSurface = Color(0xFF1B1B1F),
    surfaceVariant = Color(0xFFE3E2E6),
    onSurfaceVariant = Color(0xFF44474E),
    surfaceTint = Color(0xFF0B57D0),
    inverseSurface = Color(0xFF303034),
    inverseOnSurface = Color(0xFFF2F0F4),
    inversePrimary = Color(0xFFA8C7FA),
    error = Color(0xFFB3261E),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFF9DEDC),
    onErrorContainer = Color(0xFF410E0B),
    outline = Color(0xFF74777F),
    outlineVariant = Color(0xFFC4C6D0),
    surfaceBright = Color(0xFFFAF9FD),
    surfaceDim = Color(0xFFDBD9E0),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF3F3FA),
    surfaceContainer = Color(0xFFEEEDF3),
    surfaceContainerHigh = Color(0xFFE9E8EF),
    surfaceContainerHighest = Color(0xFFE3E2E6),
    scrim = Color(0xFF000000),
)

/* ── Material 3 Expressive · Blue 配色（深色） ── */
private val DarkColors = darkColorScheme(
    primary = Color(0xFFC0C2FD),
    onPrimary = Color(0xFF042C71),
    primaryContainer = Color(0xFF04409F),
    onPrimaryContainer = Color(0xFFE0E0FC),
    secondary = Color(0xFFC3C3E9),
    onSecondary = Color(0xFF2C2C48),
    secondaryContainer = Color(0xFF424463),
    onSecondaryContainer = Color(0xFFE0E0FE),
    tertiary = Color(0xFFFFB1D3),
    onTertiary = Color(0xFF4E2139),
    tertiaryContainer = Color(0xFF6E334E),
    onTertiaryContainer = Color(0xFFFFD8E7),
    background = Color(0xFF131317),
    onBackground = Color(0xFFE2E2E8),
    surface = Color(0xFF131317),
    onSurface = Color(0xFFE2E2E8),
    surfaceVariant = Color(0xFF2A2A2E),
    onSurfaceVariant = Color(0xFFC6C5D2),
    surfaceTint = Color(0xFFC0C2FD),
    inverseSurface = Color(0xFFE2E2E8),
    inverseOnSurface = Color(0xFF303034),
    inversePrimary = Color(0xFF3757BA),
    error = Color(0xFFF2B8B5),
    onError = Color(0xFF601410),
    errorContainer = Color(0xFF8C1D18),
    onErrorContainer = Color(0xFFF9DEDC),
    outline = Color(0xFF90909C),
    outlineVariant = Color(0xFF464651),
    surfaceBright = Color(0xFF39383F),
    surfaceDim = Color(0xFF131317),
    surfaceContainerLowest = Color(0xFF0E0E12),
    surfaceContainerLow = Color(0xFF1B1B1F),
    surfaceContainer = Color(0xFF1F1F23),
    surfaceContainerHigh = Color(0xFF2A2A2E),
    surfaceContainerHighest = Color(0xFF343439),
    scrim = Color(0xFF000000),
)

/* 圆角：对话框 28dp、卡片 20dp、文本输入框 16dp、按钮胶囊形（组件默认） */
val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(28.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

/* 字体：标题、按钮文字与标签页使用 M3 Expressive 的 emphasized 样式（更粗字重） */
private val BaseTypography = Typography()
val AppTypography: Typography = BaseTypography.copy(
    displayLarge = BaseTypography.displayLargeEmphasized,
    displayMedium = BaseTypography.displayMediumEmphasized,
    displaySmall = BaseTypography.displaySmallEmphasized,
    headlineLarge = BaseTypography.headlineLargeEmphasized,
    headlineMedium = BaseTypography.headlineMediumEmphasized,
    headlineSmall = BaseTypography.headlineSmallEmphasized,
    titleLarge = BaseTypography.titleLargeEmphasized,
    titleMedium = BaseTypography.titleMediumEmphasized,
    titleSmall = BaseTypography.titleSmallEmphasized,
    labelLarge = BaseTypography.labelLargeEmphasized,
    labelMedium = BaseTypography.labelMediumEmphasized,
    labelSmall = BaseTypography.labelSmallEmphasized,
)

@Composable
fun EnterpriseMindTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit,
) {
    MaterialExpressiveTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        motionScheme = MotionScheme.expressive(),
        shapes = AppShapes,
        typography = AppTypography,
        content = content,
    )
}
