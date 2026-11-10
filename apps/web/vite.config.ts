import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ColorSchemeScript } from '@mantine/core';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'mantine-color-scheme',
      transformIndexHtml: (html) =>
        html.replace(
          '<!-- color-scheme -->',
          renderToStaticMarkup(createElement(ColorSchemeScript, { defaultColorScheme: 'auto' })),
        ),
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: { react: ['react', 'react-dom', 'react-dom/client', 'react-router'] },
      },
    },
  },
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:3000' } },
});
