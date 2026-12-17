/** Explicit, versioned syscall policy for nested Linux sandboxes. No daemon changes. */
import { fileURLToPath, URL } from 'node:url';
import { digest, fail, readRegular } from './files.mjs';

const directory = fileURLToPath(new URL('./vendor/', import.meta.url));
const baseSha256 = 'sha256:3320527d4568265ac97a077609b1bfd4cfd0d789eeb9239b7e094b1526675406';
const sourceCommit = 'a0fa70805f742f7da15b367770d802ea2a86c68b';

export async function loadSeccompProfile(runtime) {
  if (runtime.seccompProfile === undefined) return null;
  if (runtime.seccompProfile !== 'nested-userns-v1') fail('Unregistered seccomp profile');
  const bytes = await readRegular(directory, 'moby-seccomp.json');
  if (digest(bytes) !== baseSha256) fail('Pinned seccomp baseline has changed');
  const profile = JSON.parse(bytes);
  profile.syscalls.push(
    {
      names: ['clone'],
      action: 'SCMP_ACT_ALLOW',
      // amd64: SIGCHLD | NEWNS | NEWUSER | NEWIPC | NEWPID | NEWNET.
      // Do not permit joining namespaces or a namespace-less privileged clone.
      args: [{ index: 0, value: 0x78020011, op: 'SCMP_CMP_EQ' }],
    },
    {
      names: ['unshare'],
      action: 'SCMP_ACT_ALLOW',
      args: [{ index: 0, value: 0x10000000, op: 'SCMP_CMP_EQ' }],
    },
    // These remain capability-gated by the kernel. The outer actor has no caps;
    // only a newly created user/mount namespace supplies the required local caps.
    { names: ['mount', 'pivot_root', 'umount2'], action: 'SCMP_ACT_ALLOW' },
  );
  const contents = JSON.stringify(profile);
  return {
    id: runtime.seccompProfile,
    architecture: 'amd64',
    baseSha256,
    sourceCommit,
    sha256: digest(contents),
    contents,
  };
}

export function securityOptions(runtime, profile) {
  if ((runtime.seccompProfile ?? null) !== (profile?.id ?? null))
    fail('Requested seccomp profile was not loaded');
  return ['no-new-privileges=true', ...(profile === null ? [] : [`seccomp=${profile.contents}`])];
}
