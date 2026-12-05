import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { entrySourcePath, localPathProblem } from './catalog.mjs';
import { HOSTS, LEGACY_POLICY_PATH } from './policy.mjs';

export async function writeBootstrapFixture(source, root) {
  const copy = async path => {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await cp(join(source, path), join(root, path), { recursive: true });
  };

  await copy('sources/knowledgebase.json');
  await copy(LEGACY_POLICY_PATH);
  const { entries } = JSON.parse(await readFile(join(root, LEGACY_POLICY_PATH), 'utf8'));

  // The fixture only ships its synthetic Knowledgebase release. Keep the
  // catalog metadata and reviewed legacy entries, independent of live releases.
  for (const [host, { catalog: path }] of Object.entries(HOSTS)) {
    const catalog = JSON.parse(await readFile(join(source, path), 'utf8'));
    catalog.plugins = entries.filter(item => item.host === host).map(item => item.entry);
    for (const entry of catalog.plugins) {
      const local = entrySourcePath(host, entry);
      if (local === null) continue;
      const problem = localPathProblem(local);
      if (problem) throw new Error(`Invalid legacy fixture path "${local}": ${problem}`);
      await copy(local);
    }
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), JSON.stringify(catalog, null, 2) + '\n');
  }
}
