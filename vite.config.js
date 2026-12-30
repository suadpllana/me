import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The shell (tab bar + sync page). The three hosted apps live in apps/ and are
// built separately into dist/app/<name>/ by scripts/build.mjs.
export default defineConfig({
  plugins: [react()],
})
