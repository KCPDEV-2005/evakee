
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  server: {
    host: true,
  },

  oxc: {
    pure: ['console.log', 'console.debug'],
  },
});
