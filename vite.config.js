import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// The share-preview image travels as base64 text (src/og-image.b64.txt) so it
// can be committed through text-only tooling; the build decodes it back into
// dist/og-image.png, where the og:image meta tag already points.
const ogImage = {
  name: 'og-image',
  generateBundle() {
    const base64 = readFileSync(new URL('./src/og-image.b64.txt', import.meta.url), 'utf8');
    this.emitFile({
      type: 'asset',
      fileName: 'og-image.png',
      source: Buffer.from(base64.replace(/\s+/g, ''), 'base64'),
    });
  },
};

// base './' keeps asset paths working under https://USER.github.io/attache-shelf/
export default defineConfig({ base: './', plugins: [svelte(), ogImage] });
