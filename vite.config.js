import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const page = (path) => fileURLToPath(new URL(path, import.meta.url));

// The room (hero), the portfolio shown on its computer (/screen/), and five standalone sample sites. Each site is its own HTML
// entry so it gets a real URL (/work/<slug>/) and fully isolated styles.
const pages = {
  main: page('./index.html'),
  screen: page('./screen/index.html'),
  marigold: page('./work/marigold/index.html'),
  kurinji: page('./work/kurinji/index.html'),
  stillwater: page('./work/stillwater/index.html'),
  ninefold: page('./work/ninefold/index.html'),
  'bonjour-pondy': page('./work/bonjour-pondy/index.html'),
};

// The room's own few lines of style go into its page. As a file they queue behind the program, and nothing shows until then.
const inlineRoomStyle = {
  name: 'inline-room-style',
  enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle, path }) {
      if (!bundle || path !== '/index.html') return html;
      return html.replace(/<link rel="stylesheet" crossorigin href="\/(assets\/main-[^"]+\.css)">/, (tag, file) => (bundle[file] ? `<style>${bundle[file].source}</style>` : tag));
    },
  },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), inlineRoomStyle],
  server: { port: 5180, strictPort: true },
  build: {
    target: 'esnext', // room.js awaits its assets at the top level
    rollupOptions: {
      input: pages,
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/framer-motion')) {
            return 'vendor-motion';
          }
        }
      }
    },
    chunkSizeWarningLimit: 1000
  }
});
