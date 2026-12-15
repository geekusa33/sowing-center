import {defineConfig} from 'vite'
const url = process.env.AMPLIFY_BACKEND_URL
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
if (Boolean(url) !== Boolean(key) || (process.env.REQUIRE_AMPLIFY && !url)) {
  throw new Error('Missing Amplify backend URL or publishable key')
}
export default defineConfig({
  define: {
    __BACKEND_URL__: JSON.stringify(url || ''),
    __PUBLIC_KEY__: JSON.stringify(key || '')
  },
  resolve: {alias: {'workspace-client': url ? '@aws-amplifygen3/backend-client-js' : new URL('./offline.js',import.meta.url).pathname}}
})
