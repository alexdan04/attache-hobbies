import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// base './' keeps asset paths working under https://USER.github.io/attache-shelf/
export default defineConfig({ base: './', plugins: [svelte()] });
