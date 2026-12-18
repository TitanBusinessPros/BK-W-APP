import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  // GitHub project Pages serves the build under the repository name.
  // Keep the existing localhost development URL at the root.
  base: command === 'build' || isPreview ? '/BK-W-APP/' : '/',
}));
