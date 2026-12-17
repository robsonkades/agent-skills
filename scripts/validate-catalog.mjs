#!/usr/bin/env node
/** Validate every package using the production loader, validator and registered adapters. */
import { fileURLToPath, URL } from 'node:url';
import { ExitCode } from '@jvm-expert/core';
import {
  inspectCatalog,
  printCatalogError,
  printCatalogValidation,
} from './catalog-validation.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || args.some((arg) => arg.startsWith('-'))) {
  console.error('Usage: node scripts/validate-catalog.mjs [catalog-directory]');
  process.exitCode = ExitCode.USAGE;
} else {
  try {
    const catalog = await inspectCatalog(
      args[0] ?? fileURLToPath(new URL('../skills/', import.meta.url)),
    );
    printCatalogValidation(catalog);
    process.exitCode = catalog.exitCode;
  } catch (error) {
    process.exitCode = printCatalogError(error);
  }
}
