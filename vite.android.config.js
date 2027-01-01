import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Android must bundle the actual accounting application (app.html),
// not the public download/landing page (index.html).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      input: 'app.html'
    }
  }
});
