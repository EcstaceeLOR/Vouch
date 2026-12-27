import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// These two headers let the encryption library use several threads. Without them it still works,
// but more slowly. The deployed site sends the same headers from public/_headers.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  plugins: [react()],
  server: { headers },
  preview: { headers },
  worker: { format: 'es' },
  build: { target: 'es2022' },
  optimizeDeps: { exclude: ['@zama-fhe/sdk', '@fhevm/sdk'] },
});
