/** Bounded, read-only input inspection and fresh output directories. Never executes inputs. */
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { constants } from 'node:fs';
import { lstat, mkdir, mkdtemp, open, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { AgentSkillsError, ErrorCode, inspectPath, normalizeSafePath } from '@jvm-expert/core';

export const MAX_FILE_BYTES = 1024 * 1024;
export const MAX_TOTAL_BYTES = 8 * MAX_FILE_BYTES;
export const MAX_FILES = 512;

export function fail(message, code = ErrorCode.INVALID_PACKAGE) {
  throw new AgentSkillsError(code, message, {
    hints: [
      'Use ordinary files within the declared evaluation inputs; see scripts/evaluation/README.md',
    ],
  });
}

export function safePath(path) {
  if (typeof path !== 'string') fail('Expected a relative file path', ErrorCode.UNSAFE_PATH);
  const violation = inspectPath(path);
  if (violation !== undefined || normalizeSafePath(path) !== path) {
    fail(`Unsafe or noncanonical evaluation path: ${path}`, ErrorCode.UNSAFE_PATH);
  }
  return path;
}

async function stat(path) {
  try {
    const result = await lstat(path);
    if (result.isSymbolicLink()) fail(`Linked evaluation input: ${path}`, ErrorCode.UNSAFE_PATH);
    return result;
  } catch (error) {
    if (error instanceof AgentSkillsError) throw error;
    throw new AgentSkillsError(ErrorCode.IO_ERROR, `Cannot inspect ${path}: ${error.message}`);
  }
}

export async function directory(path) {
  const absolute = resolve(path);
  if (!(await stat(absolute)).isDirectory()) fail(`Expected a directory: ${absolute}`);
  return absolute;
}

export async function readRegular(root, path) {
  const parts = safePath(path).split('/');
  let absolute = await directory(root);
  for (const part of parts.slice(0, -1)) absolute = await directory(join(absolute, part));
  absolute = join(absolute, parts.at(-1));
  const info = await stat(absolute);
  if (!info.isFile() || info.nlink !== 1)
    fail(`Expected an unlinked regular file: ${path}`, ErrorCode.UNSAFE_PATH);
  if (info.size > MAX_FILE_BYTES) fail(`File exceeds ${MAX_FILE_BYTES} bytes: ${path}`);
  let handle;
  try {
    handle = await open(absolute, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    const opened = await handle.stat();
    if (
      !opened.isFile() ||
      opened.nlink !== 1 ||
      opened.ino !== info.ino ||
      opened.dev !== info.dev
    ) {
      fail(`Input changed during inspection: ${path}`, ErrorCode.UNSAFE_PATH);
    }
    // Read at most one byte beyond the limit even if another process grows the file.
    const buffer = Buffer.alloc(MAX_FILE_BYTES + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length, length);
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length > MAX_FILE_BYTES) fail(`File exceeds ${MAX_FILE_BYTES} bytes: ${path}`);
    return buffer.subarray(0, length);
  } catch (error) {
    if (error instanceof AgentSkillsError) throw error;
    throw new AgentSkillsError(ErrorCode.IO_ERROR, `Cannot read ${path}: ${error.message}`);
  } finally {
    await handle?.close();
  }
}

export function parseJson(bytes, label) {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    fail(`Invalid JSON in ${label}: ${error.message}`);
  }
}

export function digest(bytes) {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

export function records(files) {
  return [...files]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: digest(bytes) }));
}

export function snapshot(files) {
  return digest(JSON.stringify(records(files)));
}

export function assertNames(paths) {
  const names = paths.map((path) => safePath(path).toLowerCase());
  const unique = new Set(names);
  if (unique.size !== names.length)
    fail('Duplicate or case-alias evaluation paths', ErrorCode.UNSAFE_PATH);
  for (const name of names) {
    const parts = name.split('/');
    for (let i = 1; i < parts.length; i++) {
      if (unique.has(parts.slice(0, i).join('/'))) {
        fail(`A file is also used as a directory: ${name}`, ErrorCode.UNSAFE_PATH);
      }
    }
  }
}

export function bounded(files) {
  assertNames([...files.keys()]);
  if (files.size > MAX_FILES) fail(`Evaluation tree exceeds ${MAX_FILES} files`);
  let total = 0;
  for (const [path, bytes] of files) {
    if (bytes.length > MAX_FILE_BYTES) fail(`File exceeds ${MAX_FILE_BYTES} bytes: ${path}`);
    total += bytes.length;
  }
  if (total > MAX_TOTAL_BYTES) fail(`Evaluation tree exceeds ${MAX_TOTAL_BYTES} bytes`);
  return files;
}

export async function readTree(root) {
  root = await directory(root);
  const files = new Map();
  async function visit(parent) {
    const entries = await readdir(parent === '' ? root : join(root, parent), {
      withFileTypes: true,
    });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const path = parent === '' ? entry.name : `${parent}/${entry.name}`;
      safePath(path);
      const info = await stat(join(root, path));
      if (info.isDirectory()) await visit(path);
      else files.set(path, await readRegular(root, path));
      bounded(files);
    }
  }
  await visit('');
  return bounded(files);
}

export async function freshDirectory(prefix) {
  return mkdtemp(join(tmpdir(), prefix));
}

/** Caller owns a newly created directory; never replaces an existing file. */
export async function writeFiles(root, files) {
  bounded(files);
  for (const [path, bytes] of files) {
    const parts = safePath(path).split('/');
    await mkdir(join(root, ...parts.slice(0, -1)), { recursive: true });
    await writeFile(join(root, ...parts), bytes, { flag: 'wx' });
  }
}
