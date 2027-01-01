import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'
import 'material-symbols/rounded.css'
import './index.css'
import './material'
import { StoreProvider } from './store'
import { AdminApp } from './AdminApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider scope="admin">
      <AdminApp />
    </StoreProvider>
  </StrictMode>,
)
