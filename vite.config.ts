import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const single = process.env.SINGLE === '1'
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]

// Allow GitHub Actions to override the base path.
// Custom domain deployments use '/'.
const configuredBase = process.env.PAGES_BASE_PATH

const defaultBase =
  repo && !repo.endsWith('.github.io')
    ? `/${repo}/`
    : '/'

export default defineConfig({
  base: single ? './' : (configuredBase ?? defaultBase),
  define: { DEMO: JSON.stringify(process.env.VITE_DEMO === '1') },
  plugins: [react(), ...(single ? [viteSingleFile()] : [])],
})
