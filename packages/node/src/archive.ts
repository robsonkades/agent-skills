import { createGunzip } from 'node:zlib';
import { Parser, type EntryData } from 'tar';
import {
  AgentSkillsError,
  ErrorCode,
  type ArchiveEntry,
  type ArchiveReader,
} from '@jvm-expert/core';

export interface ArchiveLimits {
  readonly maxEntries: number;
  readonly maxEntryBytes: number;
  readonly maxTotalBytes: number;
}

export const DEFAULT_ARCHIVE_LIMITS: ArchiveLimits = {
  maxEntries: 5_000,
  maxEntryBytes: 16 * 1024 * 1024,
  maxTotalBytes: 64 * 1024 * 1024,
};

// Allow room for headers, extended names, block padding and the end marker.
// Count even the bytes the tar parser skips, including padding after the last entry.
const TAR_OVERHEAD_ALLOWANCE = 16 * 1024 * 1024;

/** Read .tar.gz in memory. SafeExtractor owns path, link and package policy. */
export class NodeArchiveReader implements ArchiveReader {
  private readonly limits: ArchiveLimits;

  constructor(limits: ArchiveLimits = DEFAULT_ARCHIVE_LIMITS) {
    this.limits = limits;
  }

  async read(data: Uint8Array): Promise<readonly ArchiveEntry[]> {
    // Preserve backslashes on all platforms and fail on malformed headers or bodies.
    const parser = new Parser({ strict: true, platform: 'posix' });
    const entries: ArchiveEntry[] = [];
    let totalBytes = 0;
    let inflatedBytes = 0;
    let body: Uint8Array = new Uint8Array(0);
    let offset = 0;

    const drain = () => {
      for (let event = parser.next(); event; event = parser.next()) {
        if (event.type === 'entry') {
          const entry = this.startEntry(event.entry, entries.length, totalBytes);
          totalBytes += entry.size;
          entries.push(entry);
          body = entry.bytes;
          offset = 0;
        } else if (event.type === 'body') {
          body.set(event.data, offset);
          offset += event.data.byteLength;
        } else if (event.type === 'entryEnd' && offset !== body.byteLength) {
          throw new AgentSkillsError(ErrorCode.UNSAFE_ARCHIVE, 'Archive entry size mismatch', {
            data: { expected: body.byteLength, actual: offset },
          });
        }
      }
    };

    try {
      // A tar end marker can precede the gzip trailer. Finish gunzip to check its
      // checksum and length even after the parser has stopped emitting entries.
      const gunzip = createGunzip();
      gunzip.end(data);
      for await (const chunk of gunzip) {
        inflatedBytes += chunk.byteLength;
        if (inflatedBytes > this.limits.maxTotalBytes + TAR_OVERHEAD_ALLOWANCE) {
          throw new AgentSkillsError(
            ErrorCode.UNSAFE_ARCHIVE,
            'Decompressed archive exceeds its byte limit',
            {
              data: { inflatedBytes },
            },
          );
        }
        parser.push(chunk);
        drain();
      }
      parser.end();
      drain();
    } catch (cause) {
      if (cause instanceof AgentSkillsError) throw cause;
      throw new AgentSkillsError(ErrorCode.UNSAFE_ARCHIVE, 'Could not read archive', {
        details: [cause instanceof Error ? cause.message : String(cause)],
        hints: ['Check that the download is a complete, valid .tar.gz package'],
        cause,
      });
    }
    return entries;
  }

  private startEntry(entry: EntryData, count: number, totalBytes: number): ArchiveEntry {
    const { maxEntries, maxEntryBytes, maxTotalBytes } = this.limits;
    if (count >= maxEntries) {
      throw new AgentSkillsError(
        ErrorCode.UNSAFE_ARCHIVE,
        `Archive contains more than ${maxEntries} entries`,
        {
          data: { maxEntries },
        },
      );
    }
    if (entry.size > maxEntryBytes) {
      throw new AgentSkillsError(
        ErrorCode.UNSAFE_ARCHIVE,
        `Archive entry exceeds ${maxEntryBytes} bytes`,
        {
          data: { path: entry.path, maxEntryBytes },
        },
      );
    }
    if (entry.size > maxTotalBytes - totalBytes) {
      throw new AgentSkillsError(
        ErrorCode.UNSAFE_ARCHIVE,
        `Archive expands to more than ${maxTotalBytes} bytes`,
        {
          data: { maxTotalBytes },
        },
      );
    }

    // The parser supplies the effective size after applying extended headers.
    return {
      path: entry.path,
      type: toEntryType(entry.type),
      size: entry.size,
      mode: entry.mode ?? 0,
      ...(entry.linkpath === undefined ? {} : { linkTarget: entry.linkpath }),
      bytes: new Uint8Array(entry.size),
    };
  }
}

function toEntryType(type: EntryData['type']): ArchiveEntry['type'] {
  switch (type) {
    case 'File':
    case 'OldFile':
    case 'ContiguousFile':
      return 'file';
    case 'Directory':
      return 'directory';
    case 'SymbolicLink':
    case 'Link':
      return 'symlink';
    default:
      return 'other';
  }
}
