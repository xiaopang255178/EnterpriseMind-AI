const { app, BrowserWindow, shell } = require('electron')
const path = require('node:path')

const devServerUrl = process.env.VITE_ADMIN_DEV_SERVER_URL

function openExternal(url) {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    shell.openExternal(url)
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 640,
    title: 'EnterpriseMind AI · 管理后台',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (devServerUrl) {
    win.loadURL(devServerUrl)
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'admin.html'))
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url)
    return { action: 'deny' }
  })

  win.webContents.on('will-navigate', (event, url) => {
    const isLocal = devServerUrl ? url.startsWith(devServerUrl) : url.startsWith('file://')
    if (!isLocal) {
      event.preventDefault()
      openExternal(url)
    }
  })
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
