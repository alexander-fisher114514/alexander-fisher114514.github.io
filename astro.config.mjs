import { defineConfig } from 'astro/config';

const siteUrl = (process.env.SITE_URL || 'https://alexander-fisher114514.github.io').replace(/\/+$/, '');

export default defineConfig({
  site: siteUrl,
  output: 'static',
  trailingSlash: 'always',
  compressHTML: true,
  build: {
    format: 'directory',
    assets: '_astro',
  },
});
