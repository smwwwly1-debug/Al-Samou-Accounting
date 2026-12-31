import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const root=dirname(fileURLToPath(import.meta.url));
export default defineConfig({root,plugins:[react()],base:'./',build:{outDir:resolve(root,'../dist/keygen-app'),emptyOutDir:false}});
