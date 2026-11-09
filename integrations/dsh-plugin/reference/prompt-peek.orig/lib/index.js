/**
 * Host half of the Prompt Peek prototype.
 *
 * The plugin is browser presentation only: the whole feature lives in the
 * `./client` export, which the web carrier serves under `/plugins` because
 * `package.json` declares `dsh.client`. This entry exists so the package is a
 * valid cordis plugin row in the host tree.
 */
export function apply() {}
