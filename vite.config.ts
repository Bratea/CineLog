import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: {
    target: 'es2020',
    cssMinify: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/vue')) return 'vue'
          if (id.includes('node_modules/lucide-vue-next')) return 'icons'
          if (id.includes('node_modules/@capacitor')) return 'capacitor'
        },
      },
    },
  },
  server: {
    watch: {
      ignored: ['**/*.apk', '**/android/build/**', '**/android/app/build/**', '**/dist/**'],
    },
  },
})
