import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';

import { decodeText, validateDirectory } from '@jvm-expert/core';
import { createValidationContext } from '../packages/cli/dist/container.js';

const dddCompatibilityIndexes = new Set([
  'references/domain/source-index.md',
  'references/use-cases/action-contracts.md',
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
  'references/persistence-testcontainers.md',
  'references/messaging-testcontainers.md',
  'references/http-contracts.md',
  'references/async-determinism.md',
  'references/spring-context.md',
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
  'references/iterator/worked-example.md': [
    'scripts/check-contracts.mjs',
    'scripts/IteratorContractCheck.java.template',
  ],
  'references/interpreter/worked-example.md': [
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

for (const [name, doc, count] of [
  ['java-language', 'java-language', 33],
  ['java-ddd', 'java-ddd-skills', 9],
  ['spring-boot', 'spring-boot', 10],
  ['gof-design-patterns', 'gof-design-patterns', 28],
  ['enterprise-application-architecture', 'enterprise-application-architecture', 21],
  ['architecture-governance', 'architecture-governance', 11],
  ['distributed-systems', 'distributed-systems', 45],
  ['database-performance', 'database-performance', 12],
  ['java-testing-strategy', 'java-testing-strategy', 6],
  // The split delivery and authoring routes are tested in engineering-workflow.test.mjs.
  ['java-concurrency', 'java-concurrency', 23],
  ['jvm-memory-gc', 'jvm-memory-gc', 19],
  ['jvm-execution', 'jvm-execution', 18],
  ['java-performance', 'java-performance', 33],
  ['jvm-platform', 'jvm-platform', 12],
]) {
  test(`each ${name} migration route is usable from one installed entrypoint`, async () => {
    const context = createValidationContext();
    const root = fileURLToPath(new URL(`../skills/${name}/`, import.meta.url));
    const report = await validateDirectory(context, root, { strict: true });
    assert.deepEqual(report.issues, []);
    const { pkg } = report;
    assert.deepEqual(pkg.manifest.dependencies, []);
    const files = new Map(pkg.files.map(({ path, bytes }) => [path, bytes]));
    const migration = await readFile(new URL(`../docs/${doc}.md`, import.meta.url), 'utf8');
    const distributed = name === 'distributed-systems';
    const testing = name === 'java-testing-strategy';
    const memory = name === 'jvm-memory-gc';
    const gof = name === 'gof-design-patterns';
    const hasDecisionTable = gof || memory || name === 'jvm-platform' || name === 'jvm-execution';
    const mergedGuides = {
      'gof-design-patterns': gofGuides,
      'distributed-systems': distributedGuides,
      'enterprise-application-architecture': architectureGuides,
      'java-performance': performanceGuides,
      'jvm-memory-gc': memoryGuides,
      'jvm-execution': executionGuides,
      'jvm-platform': platformGuides,
    }[name];
    const directRoutes =
      name === 'java-language' || name === 'database-performance' || testing || mergedGuides;
    const routes = mergedGuides
      ? /^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/(references\/[\w-]+\.md)\)/gm
      : /^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/(references\/[\w-]+\/guide\.md)\)/gm;
    const topics = new Set();
    const names = new Set();
    for (const [, old, owner, topic] of migration.matchAll(routes)) {
      assert.equal(owner, name);
      if (testing) {
        assert.equal(topic, `references/${testingAliases.get(old)}/guide.md`, old);
      }
      assert.ok(
        old === name || pkg.manifest.keywords.includes(old),
        `Missing search keyword ${old}`,
      );
      if (mergedGuides) {
        const guide = posix.basename(topic, '.md');
        assert.ok(mergedGuides[guide]?.includes(old), `Unexpected route ${old} to ${topic}`);
        assert.ok(!names.has(old), `Duplicate route for ${old}`);
      }
      topics.add(topic);
      names.add(old);
    }
    if (mergedGuides) {
      const guides = Object.keys(mergedGuides).map((guide) => `references/${guide}.md`);
      const assets =
        {
          'distributed-systems': Object.values(distributedFixtures),
          'jvm-memory-gc': memoryResources,
          'gof-design-patterns': [
            ...Object.keys(gofFixtures),
            ...Object.values(gofFixtures).flat(),
          ],
        }[name] ?? [];
      if (hasDecisionTable) {
        // The decision table covers every file. Only the migration table declares aliases.
        const decisions = [
          ...migration.matchAll(
            /^\| [^`|]+\| +\[[^\]]+\]\(\.\.\/skills\/([\w-]+)\/(references\/[\w-]+\.md)\)/gm,
          ),
        ].map(([, owner, path]) => {
          assert.equal(owner, name);
          return path;
        });
        assert.deepEqual(decisions.sort(), [...guides].sort());
        for (const path of decisions) topics.add(path);
      }
      assert.deepEqual(topics, new Set(guides));
      assert.deepEqual(names, new Set(Object.values(mergedGuides).flat()));
      assert.deepEqual(
        new Set(files.keys()),
        new Set(['SKILL.md', 'skill.yaml', ...guides, ...assets]),
      );
    } else {
      assert.equal(topics.size, count);
    }
    if (gof) {
      // The five cross-category decisions now live directly in the installed entrypoint.
      const roots = [
        ...migration.matchAll(
          /^\| `([\w-]+)` +\| +\[[^\]]+\]\(\.\.\/skills\/gof-design-patterns\/SKILL\.md\)/gm,
        ),
      ].map(([, old]) => old);
      assert.deepEqual(roots.sort(), [...gofEntryTopics].sort());
      for (const old of roots) {
        assert.ok(pkg.manifest.keywords.includes(old), `Missing search keyword ${old}`);
        names.add(old);
      }
    }
    const retiredTopics = {
      'java-performance': retiredPerformanceTopics,
      'jvm-execution': retiredExecutionTopics,
      'jvm-platform': retiredPlatformTopics,
    }[name];
    if (retiredTopics) {
      const retired = [...migration.matchAll(/^\| `([\w-]+)` +\| +Retirado +\|/gm)].map(
        ([, old]) => old,
      );
      assert.deepEqual(retired.sort(), [...retiredTopics].sort());
      for (const old of retired) {
        assert.ok(
          !names.has(old) && !pkg.manifest.keywords.includes(old),
          `Retired topic advertised: ${old}`,
        );
        names.add(old);
      }
    }
    assert.equal(names.size, count);

    for (const adapter of context.agents.all()) {
      const installed = new Map(
        adapter
          .layoutFor(pkg)
          .entries.map((entry) => [entry.path, entry.content ?? files.get(entry.copyFrom)]),
      );
      const entries = [...installed.keys()].filter((path) => posix.basename(path) === 'SKILL.md');
      assert.deepEqual(entries, ['SKILL.md']);
      const start = decodeText(installed.get('SKILL.md'));
      if (hasDecisionTable) {
        const routes = [...start.matchAll(/^\| [^|]+\| +\[[^\]]+\]\((references\/[^)]+)\)/gm)].map(
          ([, path]) => path,
        );
        assert.deepEqual(routes.sort(), [...topics].sort(), adapter.id);
        for (const path of routes) assert.deepEqual(installed.get(path), files.get(path));
      }
      for (const topic of topics) {
        assert.ok(start.includes(`](${topic})`), `${adapter.id} missing route to ${topic}`);
      }
      if (gof) {
        for (const [fixture, resources] of Object.entries(gofFixtures)) {
          assert.ok(start.includes(`](${fixture})`), `${adapter.id} missing route to ${fixture}`);
          assert.deepEqual(installed.get(fixture), files.get(fixture));
          const source = decodeText(installed.get(fixture));
          for (const resource of resources) {
            assert.ok(source.includes(`](../../${resource})`), `${fixture} must link ${resource}`);
            assert.deepEqual(installed.get(resource), files.get(resource));
          }
        }
      }
      if (testing) {
        const verifier = 'scripts/renewal-service/verify.sh';
        for (const path of [...testingBoundaries, verifier]) {
          assert.ok(start.includes(`](${path})`), `${adapter.id} missing direct route to ${path}`);
          assert.ok(
            migration.includes(`](../skills/${name}/${path})`),
            `Missing map entry ${path}`,
          );
        }
        for (const [path, bytes] of files) {
          if (path.startsWith('references/') || path.startsWith('scripts/')) {
            assert.deepEqual(installed.get(path), bytes, `${adapter.id} changed ${path}`);
          }
        }
      }
      if (memory) {
        const source = decodeText(installed.get('references/gc-log-analysis.md'));
        for (const path of memoryResources) {
          assert.ok(source.includes(`](../${path})`), `${adapter.id} missing resource ${path}`);
          assert.deepEqual(installed.get(path), files.get(path));
        }
      }
      if (distributed) {
        for (const [guide, asset] of Object.entries(distributedFixtures)) {
          const source = decodeText(installed.get(`references/${guide}.md`));
          assert.ok(
            source.includes(`](../${asset})`),
            `${adapter.id} ${guide} must route to ${asset}`,
          );
          assert.deepEqual(
            installed.get(asset),
            files.get(asset),
            `${adapter.id} changed ${asset}`,
          );
        }
      }

      // Relative Markdown links start at the referring file. Inline resource paths
      // in commands and reading instructions start at the installed package root.
      const reached = new Set(entries);
      for (const file of reached) {
        if (!file.endsWith('.md')) continue;
        const content = decodeText(installed.get(file));
        const links =
          /\]\((?!<?https?:|#)([^)]+)\)|`((?:references|assets|scripts|examples)\/[^`]+)`|^\[[^\]\n]+\]: +(?!<?https?:)(\S+)/gm;
        for (const [, relative, absolute, definition] of content.matchAll(links)) {
          const target =
            absolute ?? posix.join(posix.dirname(file), (relative ?? definition).split('#')[0]);
          if (name === 'java-ddd' && !dddCompatibilityIndexes.has(file)) {
            const historicalAsset =
              target.startsWith('assets/') && !target.startsWith('assets/examples/');
            assert.ok(
              !historicalAsset && (file === 'SKILL.md' || !dddCompatibilityIndexes.has(target)),
              `${adapter.id} ${file} routes ordinary DDD work into the snapshot at ${target}`,
            );
          }
          if (target.endsWith('/')) {
            assert.ok(
              [...installed.keys()].some((p) => p.startsWith(target)),
              `Missing directory ${target}`,
            );
            continue;
          }
          assert.ok(installed.has(target), `${adapter.id} ${file} points to missing ${target}`);
          if (directRoutes && target.endsWith('.md')) {
            assert.equal(file, 'SKILL.md', `Nested guide route from ${file} to ${target}`);
          }
          reached.add(target);
        }
      }
      for (const path of files.keys()) {
        if (
          path.endsWith('.md') ||
          ((name === 'java-ddd' || distributed || testing) && path.endsWith('.java')) ||
          (name === 'java-language' && path !== 'skill.yaml')
        )
          assert.ok(reached.has(path), `${adapter.id} cannot reach ${path}`);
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
    const source = await readFile(new URL(`../skills/java-ddd/${path}`, import.meta.url));
    assert.equal(createHash('sha256').update(source).digest('hex'), hash, path);
  }
});
