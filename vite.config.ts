import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: {
    // The public demo swaps the database and the login for made-up jobs, so it can't reach real data.
    alias: mode === 'demo'
      ? [
          { find: /^\.\/lib\/rankupApi$/, replacement: '/src/demo/api.ts' },
          { find: /^\.\/components\/AuthGate$/, replacement: '/src/demo/DemoGate.tsx' },
        ]
      : [],
  },
}));
