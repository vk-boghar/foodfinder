import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `npm run dev` serves the front end; API calls go to `npm run dev:api` (port 8788).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8788' } },
});
