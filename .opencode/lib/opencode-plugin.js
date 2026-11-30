/**
 * Test-time stand-in for the `@opencode/plugin` package.
 *
 * The two project plugins import `Plugin` only to call `Plugin.define`, and the
 * published package implements that as an identity function: it returns the
 * definition it is handed and exists for type inference alone. The package
 * itself is a per-checkout dependency (ADR-0025) that is deliberately kept out
 * of the site's manifest, so it is absent in a fresh clone and the plugin
 * suites could not resolve it there.
 *
 * `vitest.config.ts` aliases `@opencode/plugin` here, so the suites exercise the
 * same definitions the loader receives without adding the package, or its
 * dependency tree, to the repository. Keep this in step with the package: if
 * `define` ever stops being identity, this module is the wrong stand-in and the
 * suites would be testing a shape the runtime no longer accepts.
 */
export const Plugin = {
  define: (plugin) => plugin,
};
