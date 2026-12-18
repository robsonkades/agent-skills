import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gzipSync } from 'node:zlib';
import { createSync, WriteEntry } from 'tar';
import { AgentSkillsError, ErrorCode } from '@jvm-expert/core';
import { NodeArchiveReader } from '../src/archive.ts';

function archive(...entries: WriteEntry[]): Buffer {
  return Buffer.concat([...createSync({}, entries)]);
}

function unsafe(error: unknown): error is AgentSkillsError {
  return error instanceof AgentSkillsError && error.code === ErrorCode.UNSAFE_ARCHIVE;
}

describe('NodeArchiveReader', () => {
  it('reads extended names, multi-chunk binary data, directories and empty files', async () => {
    const path = `pkg/${'x'.repeat(160)}.bin`;
    const content = Uint8Array.from({ length: 70_001 }, (_, i) => i % 251);
    const input = archive(
      new WriteEntry({ path: 'pkg/', type: 'Directory' }),
      new WriteEntry({ path, mode: 0o644 }, content),
      new WriteEntry({ path: 'pkg/empty' }),
      new WriteEntry({ path: 'pkg/last' }, 'end'),
    );
    const entries = await new NodeArchiveReader().read(gzipSync(input));
    assert.equal(entries.length, 4);
    assert.equal(entries[0]?.type, 'directory');
    assert.deepEqual(entries[1], {
      path,
      type: 'file',
      mode: 0o644,
      size: content.length,
      bytes: content,
    });
    assert.equal(entries[2]?.bytes.byteLength, 0);
    assert.equal(new TextDecoder().decode(entries[3]?.bytes), 'end');
  });

  it('preserves unsafe paths, links and special types for the installer to reject', async () => {
    const input = archive(
      new WriteEntry({ path: 'pkg/../outside' }, 'bad'),
      new WriteEntry({ path: 'pkg/sym', type: 'SymbolicLink', linkpath: '../target' }),
      new WriteEntry({ path: 'pkg/hard', type: 'Link', linkpath: 'pkg/file' }),
      new WriteEntry({ path: 'pkg/pipe', type: 'FIFO' }),
    );
    const entries = await new NodeArchiveReader().read(gzipSync(input));
    assert.deepEqual(
      entries.map(({ path, type, linkTarget }) => [path, type, linkTarget]),
      [
        ['pkg/../outside', 'file', undefined],
        ['pkg/sym', 'symlink', '../target'],
        ['pkg/hard', 'symlink', 'pkg/file'],
        ['pkg/pipe', 'other', undefined],
      ],
    );
  });

  it('preserves literal backslashes across operating systems', async () => {
    const path = 'pkg\\..\\outside';
    const header = new WriteEntry({ path }).encode();
    const input = Buffer.concat([...header, Buffer.alloc(1024)]);
    const entries = await new NodeArchiveReader().read(gzipSync(input));
    assert.equal(entries[0]?.path, path);
  });

  const sample = archive(new WriteEntry({ path: 'a' }, 'foo'), new WriteEntry({ path: 'b' }, 'xy'));
  const compressed = gzipSync(sample);
  const limits = { maxEntries: 2, maxEntryBytes: 3, maxTotalBytes: 5 };

  it('accepts the exact count, entry size and aggregate size limits', async () => {
    const result = await new NodeArchiveReader(limits).read(compressed);
    assert.deepEqual(
      result.map((entry) => entry.size),
      [3, 2],
    );
  });

  for (const key of ['maxEntries', 'maxEntryBytes', 'maxTotalBytes'] as const) {
    it(`rejects an archive one over ${key} and keeps the limit diagnostic`, async () => {
      const limit = limits[key] - 1;
      const reader = new NodeArchiveReader({ ...limits, [key]: limit });
      await assert.rejects(
        reader.read(compressed),
        (error) => unsafe(error) && error.data[key] === limit,
      );
    });
  }

  it('rejects plain tar and a truncated or corrupt gzip trailer after complete entries', async () => {
    const reader = new NodeArchiveReader();
    const badChecksum = Buffer.from(compressed);
    const crc = badChecksum.length - 8;
    badChecksum[crc] = badChecksum[crc]! ^ 1;
    await assert.rejects(reader.read(sample), unsafe);
    await assert.rejects(reader.read(compressed.subarray(0, -8)), unsafe);
    await assert.rejects(reader.read(badChecksum), unsafe);
  });

  it('rejects invalid tar headers and truncated bodies inside a valid gzip stream', async () => {
    const reader = new NodeArchiveReader();
    const badHeader = Buffer.from(sample);
    badHeader[1024] = 0x63; // second header no longer matches its checksum
    await assert.rejects(reader.read(gzipSync(badHeader)), unsafe);
    await assert.rejects(reader.read(gzipSync(sample.subarray(0, 513))), unsafe);
  });

  it('rejects malformed PAX records instead of falling back to a shortened name', async () => {
    const input = archive(new WriteEntry({ path: 'x'.repeat(160) }, 'data'));
    assert.equal(input[156], 'x'.charCodeAt(0)); // PAX extended header
    input[512] = 0x21; // the record must start with its decimal length
    await assert.rejects(new NodeArchiveReader().read(gzipSync(input)), unsafe);
  });

  it('charges excess padding even after the last tar entry', async () => {
    const padding = gzipSync(Buffer.alloc(1024 * 1024));
    const padded = Buffer.concat([compressed, ...Array<Buffer>(17).fill(padding)]);
    await assert.rejects(
      new NodeArchiveReader(limits).read(padded),
      (error) => unsafe(error) && typeof error.data.inflatedBytes === 'number',
    );
  });
});
