import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { registerG1RateChecks } from './check-g1-rates.mjs';

// Reuse the CLI's cases in node --test discovery; never skip a missing interpreter.
// The explicit override is one executable path, not a shell command or argument list.
const gitAwk = join(process.env.ProgramFiles ?? 'C:/Program Files', 'Git', 'usr', 'bin', 'awk.exe');
const awk =
  process.env.GC_LOG_AWK ?? (process.platform === 'win32' && existsSync(gitAwk) ? gitAwk : 'awk');

registerG1RateChecks(awk);
