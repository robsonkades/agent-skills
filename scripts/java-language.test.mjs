import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';

import { decodeText, validateDirectory } from '@jvm-expert/core';
import { NodeFileSystem, NodeHasher } from '@jvm-expert/node';
import { LocalRegistry } from '@jvm-expert/registry';
import { createValidationContext } from '../packages/cli/dist/container.js';
import { migrationFor } from './migration-map.mjs';

const dddCompatibilityIndexes = new Set([
  'references/ddd/domain/source-index.md',
  'references/ddd/use-cases/action-contracts.md',
]);

const testingAliases = new Map([
  ['java-testing-strategy', 'strategy'],
  ['java-test-design', 'test-design'],
  ['java-test-doubles', 'test-doubles'],
  ['java-legacy-code-testing', 'legacy-code'],
  ['tdd', 'tdd'],
  ['quality-gates', 'quality-gates'],
]);

const testingBoundaries = [
  'references/testing/persistence-testcontainers.md',
  'references/testing/messaging-testcontainers.md',
  'references/testing/http-contracts.md',
  'references/testing/async-determinism.md',
  'references/testing/spring-context.md',
];

// Pin the old names independently of the current manifest and migration document.
const architectureGuides = {
  'boundaries-and-ownership': [
    'layering-and-boundaries',
    'domain-logic-organization',
    'service-layer-design',
    'data-source-patterns',
    'repository-pattern',
    'offline-concurrency-control',
  ],
  'messaging-and-consistency': ['humble-objects-and-functional-core', 'enterprise-transactions'],
  'resilience-and-isolation': [
    'enterprise-base-patterns',
    'mvc-and-request-handling',
    'patterns-and-modern-frameworks',
  ],
  'contract-evolution': [
    'orm-structural-mapping',
    'inheritance-mapping-strategies',
    'metadata-mapping',
    'view-and-representation-patterns',
    'remote-facade-and-dto',
  ],
  'scalability-and-capacity': ['query-objects-and-specifications', 'orm-behavioral-patterns'],
  'decisions-and-verification': [
    'enterprise-application-architecture',
    'pattern-selection-and-composition',
    'enterprise-architecture-smells',
  ],
};

const gofEntryTopics = [
  'gof-pattern-thinking',
  'gof-pattern-selection',
  'gof-pattern-confusion',
  'gof-pattern-antipatterns',
  'gof-patterns-in-modern-java',
];
const gofGuides = {
  creational: [
    'gof-abstract-factory',
    'gof-builder',
    'gof-factory-method',
    'gof-prototype',
    'gof-singleton',
  ],
  structural: [
    'gof-adapter',
    'gof-bridge',
    'gof-composite',
    'gof-decorator',
    'gof-facade',
    'gof-flyweight',
    'gof-proxy',
  ],
  behavioral: [
    'gof-chain-of-responsibility',
    'gof-command',
    'gof-interpreter',
    'gof-iterator',
    'gof-mediator',
    'gof-memento',
    'gof-observer',
    'gof-state',
    'gof-strategy',
    'gof-template-method',
    'gof-visitor',
  ],
};
const gofFixtures = {
  'references/patterns/iterator/worked-example.md': [
    'scripts/check-contracts.mjs',
    'scripts/IteratorContractCheck.java.template',
  ],
  'references/patterns/interpreter/worked-example.md': [
    'scripts/extract-probe.mjs',
    'assets/InterpreterProbe.java.template',
  ],
};

const distributedGuides = {
  'failure-triage': [
    'distributed-failure-catalogue',
    'distribution-boundaries',
    'failure-models',
    'gof-patterns-and-distribution',
    'microservices-architecture',
    'distributed-systems',
  ],
  'coordination-fencing': ['distributed-locks-and-leases', 'leader-election'],
  'replication-consistency': [
    'cache-sharding-and-replication',
    'caching-strategies',
    'consensus-and-quorums',
    'consistency-models',
    'cross-service-query-design',
    'session-state-strategies',
    'stateless-service-design',
  ],
  'delivery-idempotency': [
    'delivery-semantics',
    'event-driven-architecture',
    'idempotency',
    'poison-messages-and-dlq',
    'service-data-ownership',
  ],
  'transactions-sagas': ['distributed-transactions-and-sagas'],
  'ordering-replay': ['event-sourcing', 'message-ordering-and-partitioning'],
  'resilience-overload': [
    'cascading-failures',
    'circuit-breakers',
    'rate-limiting-and-load-shedding',
    'retries-and-backoff',
    'timeouts-and-deadlines',
  ],
  'sharding-rebalance': [
    'consistent-hashing',
    'hot-partitions-and-rebalancing',
    'sharding-and-partitioning',
  ],
  'routing-discovery': [
    'api-gateway-and-bff',
    'load-balancing-and-routing',
    'service-discovery',
    'service-identity-and-trust',
  ],
  'fanout-aggregation': ['distributed-aggregation-and-barriers', 'scatter-gather'],
  'consumers-streams': [
    'kafka-consumers-in-java',
    'stream-processing-runtime-performance',
    'streaming-pipeline-topologies',
    'task-queues-and-competing-consumers',
  ],
  'compatibility-rollout': [
    'progressive-service-delivery',
    'rpc-and-api-contracts',
    'schema-evolution-and-compatibility',
  ],
  'failure-injection': ['distributed-systems-testing'],
};

const distributedFixtures = {
  'coordination-fencing': 'assets/FencingProtocolChecks.java',
  'delivery-idempotency': 'assets/DeliveryRecoveryChecks.java',
  'resilience-overload': 'assets/RetryBudgetChecks.java',
  'routing-discovery': 'assets/SnapshotResolverExample.java',
};

const memoryGuides = {
  'evidence-capture': [],
  'gc-log-analysis': ['gc-fundamentals', 'gc-log-analysis', 'pause-attribution', 'safepoints'],
  'native-memory-rss': ['jvm-memory-regions', 'off-heap-memory', 'metaspace-internals'],
  'oom-triage': ['jhsdb-and-core-dumps'],
  'allocation-pressure': ['allocation-profiling', 'object-layout-and-footprint'],
  'leak-forensics': ['heap-dump-analysis', 'java-reference-types-and-leaks'],
  'collector-selection': ['jvm-gc-tuning', 'zgc-and-shenandoah'],
  'g1gc-tuning': ['g1-internals', 'g1-concurrent-marking', 'g1-tuning-for-slo'],
  'zgc-diagnostics': ['zgc-generational-internals'],
  'shenandoah-diagnostics': ['epsilon-and-shenandoah-internals'],
};
const memoryResources = [
  'assets/g1-rate-window.txt',
  'scripts/g1-rates.awk',
  'scripts/check-g1-rates.mjs',
  'scripts/check-g1-rates.test.mjs',
];

// Keep the original execution topics separate from the new safepoint route.
const executionGuides = {
  capture: ['compilation-and-inlining-logs'],
  bytecode: ['jvm-bytecode'],
  'tiers-warmup': ['jit-compilation', 'graalvm-jit'],
  'inlining-dispatch': ['jit-inlining-and-escape-analysis', 'java-reflection-and-method-handles'],
  'allocation-elimination': ['escape-analysis-internals'],
  'deoptimization-osr': ['deoptimization'],
  safepoints: [],
  'code-cache': ['code-cache-segments'],
  'generated-code': ['c2-sea-of-nodes', 'reading-jit-assembly', 'simd-and-vector-api'],
  'aot-native': ['startup-cds-crac-leyden', 'graalvm-native-image'],
};
const retiredExecutionTopics = [
  'jdk-upgrade-impact',
  'jni-and-ffm',
  'jvm-class-loading',
  'project-valhalla',
];

// Pin every v1 topic, including those without a v2 replacement. New guides have no old aliases.
const platformGuides = {
  'containers-os': ['container-awareness', 'kubernetes-service-lifecycle'],
  'runtime-diagnostics': ['linux-for-jvm'],
  'runtime-compatibility': [],
  'classloading-jpms': [],
  'bytecode-jit-agents': [],
  'native-interop': [],
  'packaging-jlink': [],
  'startup-aot-native-image': [],
};
const retiredPlatformTopics = [
  'adapter-sidecar-pattern',
  'ambassador-pattern',
  'cpu-cache-and-numa',
  'grpc-http2-service-mesh-performance',
  'io-uring-and-zero-copy',
  'numa-and-cpu-affinity',
  'serialization-performance',
  'sidecar-pattern',
  'tcp-tuning',
];

// v4 keeps the JVM parts of these routes and explicitly retires the rest of v3.
const performanceGuides = {
  profiling: [
    'java-performance',
    'performance-incident-response',
    'incident-evidence-capture',
    'jfr-and-async-profiler',
    'jfr-advanced',
    'async-profiler-advanced',
    'flame-graph-analysis',
    'ebpf-for-jvm',
    'continuous-profiling',
  ],
  'gc-memory': ['unified-logging'],
  'runtime-container': ['jvm-performance-review'],
  'hot-path-jit': ['low-latency-jvm'],
  'jmh-benchmarking': ['jmh-microbenchmarks', 'jmh-advanced'],
  verification: [
    'performance-methodology',
    'load-testing',
    'load-testing-advanced',
    'coordinated-omission',
    'performance-regression-ci',
    'latency-statistics',
    'tail-latency-analysis',
  ],
};
const retiredPerformanceTopics = [
  'architecture-and-performance',
  'capacity-planning',
  'distributed-tracing-design',
  'jvm-ml-inference',
  'littles-law-and-queueing',
  'metrics-and-cardinality',
  'opentelemetry-performance',
  'performance-engineering-program',
  'queueing-models',
  'slo-and-alerting',
  'structured-logging',
  'universal-scalability-law',
];

// Independent mapping of the old package, its new owner, topic and supported routes.
const topics = [
  ['java-language', 'java', 'language', 33],
  ['java-ddd', 'architecture', 'ddd', 9],
  ['spring-boot', 'spring-boot', '', 10],
  ['gof-design-patterns', 'architecture', 'patterns', 28],
  ['enterprise-application-architecture', 'architecture', 'application', 21],
  ['architecture-governance', 'architecture', 'governance', 11],
  ['distributed-systems', 'architecture', 'distributed', 45],
  ['database-performance', 'database', '', 12],
  ['java-testing-strategy', 'java', 'testing', 6],
  ['java-concurrency', 'java', 'concurrency', 23],
  ['jvm-memory-gc', 'java', 'memory-gc', 19],
  ['jvm-execution', 'java', 'execution', 18],
  ['java-performance', 'java', 'performance', 33],
  ['jvm-platform', 'java', 'platform', 12],
];

test('searching each former package name returns its current owner first', async () => {
  const registry = new LocalRegistry({
    name: 'official',
    root: fileURLToPath(new URL('../', import.meta.url)),
    fs: new NodeFileSystem(),
    hasher: new NodeHasher(),
  });
  for (const [name, owner] of topics) {
    const results = await registry.search({ text: name, limit: 1 });
    assert.equal(results[0]?.name, owner, name);
    assert.equal(await registry.has(name), name === owner, name);
  }
});

async function projectedPackage(owner) {
  const context = createValidationContext();
  const root = fileURLToPath(new URL(`../skills/${owner}/`, import.meta.url));
  const { issues, pkg } = await validateDirectory(context, root, { strict: true });
  assert.deepEqual(issues, []);
  assert.equal(pkg.manifest.name, owner);
  assert.deepEqual(pkg.manifest.dependencies, []);
  assert.ok(!pkg.manifest.suggests.includes(owner));
  const files = new Map(pkg.files.map(({ path, bytes }) => [path, bytes]));
  const adapters = [...context.agents.all()];
  assert.deepEqual(adapters.map(({ id }) => id).sort(), ['claude-code', 'codex']);
  const projections = adapters.map((adapter) => {
    const installed = new Map(
      adapter
        .layoutFor(pkg)
        .entries.map((entry) => [entry.path, entry.content ?? files.get(entry.copyFrom)]),
    );
    assert.deepEqual(
      [...installed.keys()].filter((path) => posix.basename(path) === 'SKILL.md'),
      ['SKILL.md'],
    );
    for (const [path, bytes] of files) {
      if (path !== 'SKILL.md' && path !== 'skill.yaml') {
        assert.deepEqual(installed.get(path), bytes, `${adapter.id} changed ${path}`);
      }
    }
    return { installed, id: adapter.id };
  });
  return { files, projections, manifest: pkg.manifest };
}

function assertResourceLink(installed, source, target) {
  const relative = posix.relative(posix.dirname(source), target);
  assert.ok(
    decodeText(installed.get(source)).includes(
      relative.startsWith('../') ? `\`${target}\`` : `](${relative})`,
    ),
    `${source} must link ${target}`,
  );
  assert.ok(installed.has(target), target);
}

for (const owner of new Set(topics.map(([, name]) => name))) {
  test(`${owner} exposes every packaged guide and supporting example through one entrypoint`, async () => {
    const { files, projections } = await projectedPackage(owner);
    const sections = topics
      .filter(([, name, topic]) => name === owner && topic)
      .map(([, , topic]) => `references/${topic}.md`);
    for (const { installed, id } of projections) {
      for (const path of sections) assertResourceLink(installed, 'SKILL.md', path);
      const reached = new Set(['SKILL.md']);
      for (const file of reached) {
        if (!file.endsWith('.md')) continue;
        const links =
          /\]\((?!<?https?:|#)([^)]+)\)|`((?:references|assets|scripts|examples)\/[^`]+)`|^\[[^\]\n]+\]: +(?!<?https?:)(\S+)/gm;
        for (const [, relative, absolute, definition] of decodeText(installed.get(file)).matchAll(
          links,
        )) {
          const target =
            absolute ?? posix.join(posix.dirname(file), (relative ?? definition).split('#')[0]);
          if (
            owner === 'architecture' &&
            file.startsWith('references/ddd') &&
            !dddCompatibilityIndexes.has(file)
          ) {
            const historical =
              target.startsWith('assets/') && !target.startsWith('assets/examples/');
            assert.ok(
              !historical && (file === 'references/ddd.md' || !dddCompatibilityIndexes.has(target)),
              `${id} ${file} routes ordinary DDD work into the snapshot at ${target}`,
            );
          }
          if (target.endsWith('/')) {
            assert.ok(
              [...installed.keys()].some((p) => p.startsWith(target)),
              `Missing directory ${target}`,
            );
            continue;
          }
          assert.ok(installed.has(target), `${id} ${file} points to missing ${target}`);
          // Only topic selectors may route into their detailed guides. A guide
          // can hand off to a sibling selector when a separate decision arises.
          if (target.endsWith('.md') && !sections.includes(target)) {
            if (owner === 'database') assert.equal(file, 'SKILL.md');
            const direct =
              /^references\/(language|testing|patterns|distributed|application|performance|memory-gc|execution|platform)\//.exec(
                target,
              );
            if (direct && sections.length)
              assert.equal(file, `references/${direct[1]}.md`, `Nested route to ${target}`);
          }
          reached.add(target);
        }
      }
      for (const path of files.keys()) {
        if (
          path.endsWith('.md') ||
          (owner === 'architecture' && path.endsWith('.java')) ||
          (owner === 'java' && path !== 'skill.yaml')
        ) {
          assert.ok(reached.has(path), `${id} cannot reach ${path}`);
        }
      }
    }
  });
}

for (const [name, owner, topic, count] of topics) {
  test(`each ${name} migration route is usable from one installed entrypoint`, async () => {
    const { files, projections, manifest } = await projectedPackage(owner);
    const migration = await migrationFor(name);
    const start = topic ? `references/${topic}.md` : 'SKILL.md';
    const prefix = topic ? `references/${topic}/` : 'references/';
    if (name !== owner) assert.ok(manifest.keywords.includes(name), name);
    assert.ok(migration.includes(`](../skills/${owner}/${start})`));
    const mergedGuides = {
      'gof-design-patterns': gofGuides,
      'distributed-systems': distributedGuides,
      'enterprise-application-architecture': architectureGuides,
      'java-performance': performanceGuides,
      'jvm-memory-gc': memoryGuides,
      'jvm-execution': executionGuides,
      'jvm-platform': platformGuides,
    }[name];
    const names = new Set();
    const targets = new Set();
    const pattern = /^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/([\w./-]+\.md)\)/gm;
    const roots = [];
    for (const [, old, packageName, path] of migration.matchAll(pattern)) {
      assert.equal(packageName, owner);
      assert.ok(!names.has(old), `Duplicate route for ${old}`);
      assert.ok(old === owner || manifest.keywords.includes(old), `Missing search keyword ${old}`);
      names.add(old);
      if (topic === 'patterns' && path === start) {
        roots.push(old);
        continue;
      }
      assert.ok(path.startsWith(prefix), path);
      if (topic === 'testing')
        assert.equal(path, `${prefix}${testingAliases.get(old)}/guide.md`, old);
      if (mergedGuides) {
        const guide = posix.basename(path, '.md');
        assert.equal(path, `${prefix}${guide}.md`);
        assert.ok(mergedGuides[guide]?.includes(old), `Unexpected route ${old} to ${path}`);
      } else {
        assert.match(path.slice(prefix.length), /^[\w-]+\/guide\.md$/);
      }
      targets.add(path);
    }
    const decisionTable = ['patterns', 'memory-gc', 'platform', 'execution'].includes(topic);
    if (mergedGuides) {
      const guides = Object.keys(mergedGuides).map((guide) => `${prefix}${guide}.md`);
      if (decisionTable) {
        const decisions = [
          ...migration.matchAll(
            /^\| [^`|]+\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/(references\/[\w/-]+\.md)\)/gm,
          ),
        ].map(([, packageName, path]) => {
          assert.equal(packageName, owner);
          return path;
        });
        assert.deepEqual(decisions.sort(), [...guides].sort());
        for (const path of decisions) targets.add(path);
      }
      assert.deepEqual(targets, new Set(guides));
      const extras = topic === 'patterns' ? Object.keys(gofFixtures) : [];
      assert.deepEqual(
        new Set([...files.keys()].filter((path) => path.startsWith(prefix))),
        new Set([...guides, ...extras]),
      );
      assert.deepEqual(roots.sort(), topic === 'patterns' ? [...gofEntryTopics].sort() : []);
      assert.deepEqual(names, new Set([...Object.values(mergedGuides).flat(), ...roots]));
    } else {
      assert.equal(targets.size, count);
    }
    const retiredTopics =
      {
        'java-performance': retiredPerformanceTopics,
        'jvm-execution': retiredExecutionTopics,
        'jvm-platform': retiredPlatformTopics,
      }[name] ?? [];
    const retired = [...migration.matchAll(/^\| `([\w-]+)` +\| +Retirado +\|/gm)].map(
      ([, old]) => old,
    );
    assert.deepEqual(retired.sort(), [...retiredTopics].sort());
    for (const old of retired) {
      assert.ok(
        !names.has(old) && !manifest.keywords.includes(old),
        `Retired topic advertised: ${old}`,
      );
      names.add(old);
    }
    assert.equal(names.size, count);
    for (const { installed } of projections) {
      if (decisionTable) {
        const routes = [
          ...decodeText(installed.get(start)).matchAll(/^\| [^|]+\| +\[[^\]]+\]\(([^)]+\.md)\)/gm),
        ].map(([, path]) => posix.join(posix.dirname(start), path));
        // GoF hands off boundary decisions to three sibling guides in architecture.
        const handoffs =
          topic === 'patterns'
            ? ['references/application.md', 'references/ddd.md', 'references/distributed.md']
            : [];
        assert.deepEqual(routes.sort(), [...targets, ...handoffs].sort());
      }
      for (const path of targets) assertResourceLink(installed, start, path);
      if (topic === 'patterns') {
        for (const [fixture, resources] of Object.entries(gofFixtures)) {
          assertResourceLink(installed, start, fixture);
          for (const resource of resources) assertResourceLink(installed, fixture, resource);
        }
      }
      if (topic === 'testing') {
        for (const path of [...testingBoundaries, 'scripts/renewal-service/verify.sh']) {
          assertResourceLink(installed, start, path);
          assert.ok(
            migration.includes(`](../skills/${owner}/${path})`),
            `Missing map entry ${path}`,
          );
        }
      }
      if (topic === 'memory-gc') {
        for (const path of memoryResources)
          assertResourceLink(installed, `${prefix}gc-log-analysis.md`, path);
      }
      if (topic === 'distributed') {
        for (const [guide, asset] of Object.entries(distributedFixtures))
          assertResourceLink(installed, `${prefix}${guide}.md`, asset);
      }
    }
  });
}

test('DDD preserves all four application base classes from enterprise architecture 2.1.0', async () => {
  const base = 'assets/application/src';
  const pkg = 'java/com/robsonkades/admin/catalogo/application';
  // The duplicate Java sources retired in 3.0.0. Keep exact byte compatibility with 2.1.0.
  const baseline = {
    UseCase: '6be8a9ab23181a6a0aff8792fb15ef90d6e5fe533c6d7c3c0a9aafc68d5db815',
    UnitUseCase: '807cb17549ecdcd8b585e87962b2e8d2c4f1fd91642270f9acbcfbde42025a32',
    NullaryUseCase: 'fef4a59bef522d452af7aaba9b96c4c6642d9dc15a97cd323db8fe1a38bf1c12',
    UseCaseTest: 'f7e635eab33ea698baf4cfdee6b261b85ea82a78542b0e9cb9ff951a830a8208',
  };
  for (const [type, hash] of Object.entries(baseline)) {
    const path = `${base}/${type.endsWith('Test') ? 'test' : 'main'}/${pkg}/${type}.java`;
    const source = await readFile(new URL(`../skills/architecture/${path}`, import.meta.url));
    assert.equal(createHash('sha256').update(source).digest('hex'), hash, path);
  }
});
