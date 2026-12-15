import { defineConfig } from 'vitest/config'

export default defineConfig({
  // asset paths relativos para o GitHub Pages em subpasta do repositório
  base: './',
  test: {
    environment: 'node',
  },
})
