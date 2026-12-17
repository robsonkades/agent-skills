/** Shared package-validation gate for the catalog command and registry generation. */
import {
  AgentSkillsError,
  ErrorCode,
  ExitCode,
  exitCodeFor,
  isAgentSkillsError,
  validateDirectory,
} from '@jvm-expert/core';
import { createValidationContext } from '../packages/cli/dist/container.js';

export async function inspectCatalog(directory) {
  const context = createValidationContext();
  const root = context.fs.resolve(directory);
  const entries = (await context.fs.readDir(root))
    .filter((entry) => entry.isDirectory || entry.isSymbolicLink)
    .sort((a, b) => a.name.localeCompare(b.name));
  if (entries.length === 0) {
    throw new AgentSkillsError(
      ErrorCode.INVALID_PACKAGE,
      `Catalog has no package directories: ${root}`,
      {
        hints: ['Pass a catalog directory containing skill package directories'],
      },
    );
  }

  const results = [];
  const exitCodes = [];
  let errorCount = 0;
  let warningCount = 0;
  for (const entry of entries) {
    try {
      // Do not silently omit linked packages or follow them outside the catalog.
      if (entry.isSymbolicLink) {
        throw new AgentSkillsError(
          ErrorCode.UNSAFE_PATH,
          `Symbolic links are not allowed as catalog packages: ${entry.name}`,
          { hints: ['Replace the link with a real package directory'] },
        );
      }
      const report = await validateDirectory(context, context.fs.join(root, entry.name), {
        strict: true,
      });
      results.push({ name: entry.name, report });
      errorCount += report.errors.length;
      warningCount += report.warnings.length;
      if (!report.ok) exitCodes.push(ExitCode.VALIDATION);
    } catch (error) {
      // An unloadable package must not hide problems in the remaining directories.
      results.push({ name: entry.name, error });
      errorCount += 1;
      exitCodes.push(exitCodeFor(error));
    }
  }

  // Preserve the distinct public statuses. Security takes precedence over I/O and validation.
  const exitCode = exitCodes.includes(ExitCode.SECURITY)
    ? ExitCode.SECURITY
    : exitCodes.includes(ExitCode.FAILURE)
      ? ExitCode.FAILURE
      : (exitCodes[0] ?? ExitCode.OK);
  return { results, exitCode, errorCount, warningCount };
}

export function printCatalogError(error) {
  const code = isAgentSkillsError(error) ? error.code : ErrorCode.INTERNAL;
  console.error(`${code}: ${error instanceof Error ? error.message : String(error)}`);
  if (isAgentSkillsError(error)) {
    for (const detail of error.details) console.error(`  ${detail}`);
    for (const hint of error.hints) console.error(`  Try: ${hint}`);
  }
  return exitCodeFor(error);
}

export function printCatalogValidation(catalog) {
  for (const result of catalog.results) {
    if (!result.report) {
      console.error(`ERROR ${result.name}`);
      printCatalogError(result.error);
      continue;
    }
    const { report } = result;
    const status = !report.ok ? 'ERROR' : report.warnings.length ? 'WARN' : 'OK';
    console.log(`${status} ${result.name}`);
    for (const issue of report.issues) {
      console.error(`  ${issue.severity} ${issue.rule} at ${issue.at}: ${issue.message}`);
      if (issue.hint) console.error(`    Try: ${issue.hint}`);
    }
  }
  console.log(
    `Catalog validation: ${catalog.results.length} packages checked, ${catalog.errorCount} errors, ${catalog.warningCount} warnings`,
  );
}
