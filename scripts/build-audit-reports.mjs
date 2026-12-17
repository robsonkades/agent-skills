import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { format } from 'prettier';

const root = process.cwd();
const skillsRoot = join(root, 'skills');
const auditRoot = join(root, 'docs', 'audit');
const categories = {
  A: 'JVM Memory and Garbage Collection',
  B: 'JVM Execution and Compilation',
  C: 'Measurement, Profiling and Observability',
  D: 'Concurrency and Parallelism',
  E: 'Platform, OS and Hardware',
  F: 'Distributed Systems and Messaging',
  G: 'Java Language Craftsmanship',
  H: 'Design Patterns (Gang of Four)',
  I: 'Enterprise Application Architecture',
  J: 'Architecture Governance and Evolution',
  K: 'Testing',
  L: 'Engineering Process and Delivery',
  M: 'Data Access Performance',
  uncategorized: 'Uncategorized in SKILLS.md',
};

function git(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' });
}

function categoryMap() {
  const text = readFileSync(join(root, 'SKILLS.md'), 'utf8');
  const result = new Map();
  let category;
  for (const line of text.split(/\r?\n/)) {
    const heading = line.match(/^### ([A-M])\. /);
    if (heading) category = heading[1];
    const skill = line.match(/^#### `([^`]+)`/);
    if (category && skill) result.set(skill[1], category);
  }
  return result;
}

function manifestVersion(text) {
  return text.match(/^version:\s*(.+)$/m)?.[1]?.trim() ?? 'unknown';
}

function fromBaseline(path, commit) {
  try {
    return execFileSync('git', ['show', `${commit}:${path}`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return '';
  }
}

function diffStats(commit, untracked) {
  // Include staged and unstaged changes against the same resolved baseline.
  const text = git(['diff', commit, '--numstat', '--no-renames', '-z', '--', 'skills']);
  const result = new Map();
  const entryFor = (path) => {
    const skill = path.split('/')[1];
    if (!result.has(skill)) {
      result.set(skill, { added: 0, removed: 0, binary: 0, untracked: 0, files: [] });
    }
    return result.get(skill);
  };
  for (const line of text.split('\0').filter(Boolean)) {
    const firstTab = line.indexOf('\t');
    const secondTab = line.indexOf('\t', firstTab + 1);
    const added = line.slice(0, firstTab);
    const removed = line.slice(firstTab + 1, secondTab);
    const path = line.slice(secondTab + 1);
    const stats = entryFor(path);
    if (added === '-' || removed === '-') {
      stats.binary += 1;
    } else {
      stats.added += Number(added);
      stats.removed += Number(removed);
    }
    stats.files.push(path);
  }
  for (const path of untracked) {
    const stats = entryFor(path);
    stats.untracked += 1;
    stats.files.push(path);
  }
  return result;
}

const generatedAt = new Date().toISOString();
const baselineCommit = git(['rev-parse', '--verify', 'HEAD']).trim();
const mapping = categoryMap();
const untracked = git(['ls-files', '--others', '--exclude-standard', '-z', '--', 'skills'])
  .split('\0')
  .filter(Boolean);
const sourceFiles = [
  ...new Set([
    ...git(['ls-files', '--cached', '-z', '--', 'skills']).split('\0').filter(Boolean),
    ...untracked,
  ]),
].filter((path) => existsSync(join(root, path)) && lstatSync(join(root, path)).isFile());
const changes = diffStats(baselineCommit, untracked);
const records = readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
  .flatMap((name) => {
    const files = sourceFiles.filter((path) => path.startsWith(`skills/${name}/`)).sort();
    if (!files.length) return [];
    const manifestPath = `skills/${name}/skill.yaml`;
    const manifest = files.includes(manifestPath)
      ? readFileSync(join(root, manifestPath), 'utf8')
      : '';
    return [
      {
        name,
        category: mapping.get(name) ?? 'uncategorized',
        version: manifestVersion(manifest),
        beforeVersion: manifestVersion(fromBaseline(manifestPath, baselineCommit)),
        files,
        referenceCount: files.filter((path) => path.startsWith(`skills/${name}/references/`))
          .length,
        stats: changes.get(name),
      },
    ];
  });

const scope =
  'Inventory includes existing regular files tracked by Git or untracked and not ignored. Ignored local artifacts and symlinks are excluded. These are source counts, not a validated shipped or installed file set.';
const evidence =
  'This command collects source metadata and Git differences. It does not assess technical correctness, review defects, run tests, or run or ingest behavioral evaluations. Quality and the effect of changes remain unknown; unchanged content is not evidence of a successful review.';
const provenance = `Generated at ${generatedAt}. Baseline: HEAD resolved to \`${baselineCommit}\`. Tracked changes include staged and unstaged differences against that commit; untracked files are counted separately. Changes are reported for skills present in this inventory.`;
const uncategorized = records.filter((record) => record.category === 'uncategorized').length;
const taxonomy = `Categories come from SKILLS.md; **${uncategorized} skills are uncategorized**. Missing taxonomy entries are reported without inferring a category or a quality judgment.`;

const inventoryLines = [
  '# Current skill source inventory',
  '',
  provenance,
  '',
  `**${records.length} skills** and **${records.reduce((sum, record) => sum + record.files.length, 0)} source files**.`,
  '',
  scope,
  '',
  taxonomy,
  '',
  '| Category | Skill | Version | Files | References | Differences from baseline |',
  '| --- | --- | --- | ---: | ---: | --- |',
];
for (const record of records) {
  inventoryLines.push(
    `| ${record.category} | \`${record.name}\` | ${record.version} | ${record.files.length} | ${record.referenceCount} | ${record.stats ? 'yes' : 'no'} |`,
  );
}
inventoryLines.push(
  '',
  '## File inventory',
  '',
  '| Path | Skill | Type | Bytes |',
  '| --- | --- | --- | ---: |',
);
for (const record of records) {
  for (const path of record.files) {
    const type = path.endsWith('/SKILL.md')
      ? 'entrypoint'
      : path.endsWith('/skill.yaml')
        ? 'manifest'
        : path.includes('/references/')
          ? 'reference'
          : 'supporting file';
    inventoryLines.push(
      `| \`${path}\` | \`${record.name}\` | ${type} | ${lstatSync(join(root, path)).size} |`,
    );
  }
}

const observationLines = [
  '# Per-skill source observations and evaluation status',
  '',
  'The legacy filename SKILL-SCORES.md is retained to replace previous generated scorecards. Numerical quality scores and inferred before/after improvements have been retired.',
  '',
  provenance,
  '',
  scope,
  '',
  evidence,
  '',
  taxonomy,
  '',
  'Tracked line additions/removals below come from Git numstat. Binary changes have no line counts, and untracked files are not included in tracked line totals. File counts, reference counts, keywords and diff size do not establish accuracy, completeness or improvement.',
  '',
];
for (const [category, label] of Object.entries(categories)) {
  const members = records.filter((record) => record.category === category);
  if (!members.length) continue;
  observationLines.push(`## ${category} — ${label}`, '');
  for (const record of members) {
    const stats = record.stats;
    observationLines.push(
      `### \`${record.name}\``,
      '',
      '| Observation | Value |',
      '| --- | --- |',
      `| Version at baseline | ${record.beforeVersion} |`,
      `| Current version | ${record.version} |`,
      `| Source files | ${record.files.length} |`,
      `| Reference files | ${record.referenceCount} |`,
      `| Tracked text lines added | ${stats?.added ?? 0} |`,
      `| Tracked text lines removed | ${stats?.removed ?? 0} |`,
      `| Tracked binary files changed | ${stats?.binary ?? 0} |`,
      `| Untracked files | ${stats?.untracked ?? 0} |`,
      '',
      `**Changed paths:** ${
        stats
          ? [...new Set(stats.files)]
              .sort()
              .map((path) => `\`${path}\``)
              .join(', ')
          : 'none relative to the stated baseline'
      }.`,
      '',
      '**Technical assessment:** not performed by this command. **Behavioral evaluation:** not measured by this command. **Effect of changes:** unknown.',
      '',
    );
  }
}

mkdirSync(auditRoot, { recursive: true });
for (const [name, lines] of [
  ['INVENTORY.md', inventoryLines],
  ['SKILL-SCORES.md', observationLines],
]) {
  writeFileSync(
    join(auditRoot, name),
    await format(`${lines.join('\n')}\n`, { parser: 'markdown' }),
  );
}

console.log(
  JSON.stringify(
    {
      generatedAt,
      baselineCommit,
      inventoryScope: 'git-visible-regular-source-files',
      evaluation: { status: 'not-measured', scope: evidence },
      skills: records.length,
      files: records.reduce((sum, record) => sum + record.files.length, 0),
      changed: records.filter((record) => record.stats).length,
      uncategorized,
      categories: Object.fromEntries(
        Object.keys(categories).map((category) => {
          const members = records.filter((record) => record.category === category);
          return [
            category,
            { count: members.length, changed: members.filter((record) => record.stats).length },
          ];
        }),
      ),
    },
    null,
    2,
  ),
);
