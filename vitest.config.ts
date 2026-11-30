import { fileURLToPath } from 'node:url';

import { getViteConfig } from 'astro/config';
import { configDefaults } from 'vitest/config';

// `.impeccable-skill` is a vendored submodule, so exclude its own suite and
// keep the Vitest defaults.
export default getViteConfig({
  resolve: {
    // The project plugins import `@opencode/plugin` for `Plugin.define` only,
    // and the package is a per-checkout dependency that never lands in this
    // manifest (ADR-0025). It is absent in a fresh clone, so resolve it to the
    // identity stand-in under the tests instead of failing to load the plugin.
    alias: {
      '@opencode/plugin': fileURLToPath(
        new URL('./.opencode/lib/opencode-plugin.js', import.meta.url),
      ),
    },
  },
  test: {
    exclude: [...configDefaults.exclude, '.impeccable-skill/**'],
  },
});
