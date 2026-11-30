// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import alpinejs from '@astrojs/alpinejs';
import mermaid from 'astro-mermaid';
import tailwindcss from '@tailwindcss/vite';
import {
  buildXmlCharacters,
  shouldRebuildXmlCharacters,
  xmlCharacterArtifactsExist,
} from './src/utils/build-xml-characters.ts';

/** @type {() => import('astro').AstroIntegration} */
function xmlCharacterViewer() {
  return {
    name: 'xml-character-viewer',
    hooks: {
      // config:setup runs on every Astro startup. Render commands (dev,
      // build) always rebuild so pages get fresh sheet data. Non-render
      // commands (sync covers astro check/sync, plus preview) only rebuild
      // when artifacts are missing (fresh clone), otherwise skip.
      'astro:config:setup'({ command }) {
        if (shouldRebuildXmlCharacters(command, xmlCharacterArtifactsExist())) {
          buildXmlCharacters();
        }
      },
    },
  };
}

export default defineConfig({
  site: 'https://dnd-companion.lorien.cloud',
  integrations: [
    xmlCharacterViewer(),
    alpinejs({
      entrypoint: '/src/alpine.ts',
    }),
    mermaid({
      autoTheme: true,
    }),
    starlight({
      title: 'D&D Companion',
      description: 'D&D rules, Fantasy Grounds xml visualizer.',
      customCss: ['./src/styles/tailwind.css'],
      // ADR-0019: the display face is served from this repository, so the
      // head has no third-party font dependency left to warm up. The preloads
      // replace what the two preconnects used to do, and go on the faces
      // themselves because a face is only discovered once the render-blocking
      // stylesheet is parsed.
      //
      // The two body faces are here for the same reason, not as an extra.
      // Starlight is a multi-page site, so a sidebar click is a new document
      // with no font loaded, and the sidebar is `--sl-font` text: regular at
      // 400 and bold at 600 (the active entry and the group labels). Preloading
      // only the display face left the menu as the one thing that always
      // painted in Georgia first. The faces use `font-display: optional`
      // (ADR-0026), which is what turns "arrives early" into "never flips".
      //
      // The table face is here for the third time the same mechanism bites, and
      // it is the one that is easiest to miss because nothing reports it. Under
      // `optional` a face discovered at first table or aside layout has already
      // missed the deadline, so the document keeps the fallback for its whole
      // life while `document.fonts` still says "loaded" and the network panel
      // still shows a 200. Measured before these two preloads: text set in
      // `ScalySans` measured 481.30px at 48px, the exact width of the generic
      // serif fallback, and the table painted in Bookinsanity; with them the
      // first cold load measured 487px, which is the face. Both weights are
      // preloaded because tables, asides and the micro-label utility set
      // headings and figures in bold.
      head: [
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: '/fonts/Cinzel.woff2',
            as: 'font',
            type: 'font/woff2',
            crossorigin: 'anonymous',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: '/fonts/Bookinsanity.woff2',
            as: 'font',
            type: 'font/woff2',
            crossorigin: 'anonymous',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: '/fonts/Bookinsanity Bold.woff2',
            as: 'font',
            type: 'font/woff2',
            crossorigin: 'anonymous',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: '/fonts/Scaly Sans.woff2',
            as: 'font',
            type: 'font/woff2',
            crossorigin: 'anonymous',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: '/fonts/Scaly Sans Bold.woff2',
            as: 'font',
            type: 'font/woff2',
            crossorigin: 'anonymous',
          },
        },
      ],
      components: {
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/ThemeSelect.astro',
      },
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/sdelrio/dnd-astro' }
      ],
      sidebar: [
        {
          label: 'D&D rule fixes',
          items: [{ autogenerate: { directory: 'dnd' } }],
        },
        {
          label: 'D&D Tools',
          items: [{ autogenerate: { directory: 'dnd-tools' } }],
        },
        {
          label: 'Fantasy Grounds',
          items: [
            { label: 'FG Effects', slug: 'fantasy-grounds/fg-effects' },
            { label: 'Current Party', slug: 'fantasy-grounds/current-party' },
            { label: 'Character Search', slug: 'fantasy-grounds/character-search' },
          ],
        },
        // A group of its own rather than an entry in one of the three above: the
        // sidebar is global, so this is what makes the printed Handbook reachable
        // from every page of the site rather than from the homepage only. The
        // index page is contractually free of action buttons, so the download is
        // documented here instead of added there.
        {
          label: 'Handbook',
          items: [{ label: 'D&D House Rules Handbook', slug: 'handbook' }],
        },
      ],
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
