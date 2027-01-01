import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // 相对资源路径：dist 可部署在域名根路径或任意子路径下（路由使用 hash，无需服务端 rewrite）
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    // Material Web 组件与本地字体使主包略大于默认 500 kB 提示阈值，属预期体积
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html'),
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
