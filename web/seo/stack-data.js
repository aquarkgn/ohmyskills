/**
 * OhMySkills - Static Site Builder: tech-stack page catalog
 *
 * Declarative data only: every entry is expanded by build-seo-pages.js into a
 * `/rules/<slug>/index.html` page. The operating rule set (do / avoid / verify)
 * always comes from `rules`, so pages stay honest and differentiated by stack.
 *
 * `zh` fields carry the Chinese app-side framing (framer 前端 / 应用侧), used by
 * the skill data site so its Chinese pages do not read like machine translation.
 */

'use strict';

/* ----------------------------------------------------------------------------
 * 1. Rule matrix — the source of every page's three guidance lists.
 * ------------------------------------------------------------------------- */

const BASELINE = {
  do: [
    'Treat the framework version as a hard contract; read the installed major version before generating any code',
    'Keep configuration in the file the current major version actually reads',
    'Prefer boring, documented APIs over clever indirection the team cannot maintain'
  ],
  avoid: [
    'Copy-pasting snippets that predate the installed major version',
    'Introducing a new abstraction before a second real use case exists',
    'Leaving TODO comments where an assertion or test belongs'
  ],
  verify: [
    'Run the project test suite on the changed module before finishing',
    'Check the build output for new warnings introduced by the change',
    'Confirm no new dependency was added without justification'
  ],
  summary: 'Version-aware coding rules that keep AI-generated changes consistent with the installed major version.',
  keywords: 'agent rules, cursor rules, ai coding guidelines'
};

const RULES = {
  js: {
    do: [
      'Enable strict mode everywhere and treat TypeScript strict flags as non-negotiable in new files',
      'Handle every promise: await it, return it, or attach a .catch with a real recovery path',
      'Model uncertain data as `unknown` and narrow it with type guards before use'
    ],
    avoid: [
      'Floating promises (async calls fired without await or catch)',
      '`any` casts used to silence a type error instead of fixing the shape',
      'Mutating function arguments or module-level objects from shared scope'
    ],
    verify: [
      'Typecheck (`tsc --noEmit` or equivalent) passes with zero errors',
      'Lint passes and no rule was disabled inline',
      'Node/browser runtime compatibility checked against the project engines field'
    ],
    summary: 'Strict-mode JavaScript and TypeScript delivery rules for AI agents: exhaustive error handling and narrowed types.',
    keywords: 'strict typescript rules, safe javascript ai prompt, agent coding guidelines'
  },
  react: {
    do: [
      'Keep components pure during render; move side effects into effects or event handlers',
      'Lift state only as high as the closest common consumer needs it',
      'Give every list a stable key derived from the item identity, never from the array index when order can change'
    ],
    avoid: [
      'Deriving state in useEffect when a plain computed value would do',
      'Passing fresh object or function literals into memoized children every render',
      'Mixing data fetching concerns directly into presentational leaf components'
    ],
    verify: [
      'React DevTools profiler shows no render loops after the change',
      'Strict Mode double-invocation does not duplicate side effects',
      'Server and client render output match (no hydration mismatch warnings)'
    ],
    summary: 'React delivery rules for AI agents: pure render, correct state placement and stable list identity.',
    keywords: 'react agent rules, react best practices ai prompt, hooks guidelines'
  },
  frontendBuild: {
    do: [
      'Keep CSS-first theming in the config the current major version reads',
      'Code-split at route boundaries before reaching for manual chunk tuning',
      'Pin the toolchain version in the lockfile and CI image so local and CI builds match'
    ],
    avoid: [
      'Configuring tokens in files the current major version no longer reads',
      'Shipping unbounded third-party CSS or font payloads to the critical path',
      'Relying on dev-server-only behaviour that the production build does not reproduce'
    ],
    verify: [
      'Production build completes and the bundle budget is respected',
      'No critical CSS purged by the optimizer (spot-check key pages)',
      'Lighthouse/axe pass on the main route after the change'
    ],
    summary: 'Frontend build and styling rules that keep AI edits compatible with the installed major version of the toolchain.',
    keywords: 'frontend build rules, css theming ai prompt, bundler guidelines'
  },
  mobile: {
    do: [
      'Keep platform-specific code behind a thin adapter so the shared layer stays testable',
      'Handle every async navigation callback with an explicit error branch',
      'Measure first on a release build: profile mode, not debug mode'
    ],
    avoid: [
      'Running heavy computation on the UI thread during frame-critical paths',
      'Storing secrets or tokens in plain preferences',
      'Ignoring the platform back/edge-swipe gesture contract'
    ],
    verify: [
      'Verified on both target platforms, not just the emulator',
      'Cold-start time and frame budget re-measured on a mid-range device',
      'Accessibility labels present on interactive elements'
    ],
    summary: 'Cross-platform mobile delivery rules for AI agents: adapter boundaries, async safety and release-mode measurement.',
    keywords: 'mobile agent rules, flutter react-native ai prompt, app guidelines'
  },
  go: {
    do: [
      'Return wrapped errors with context using `fmt.Errorf("...: %w", err)` and inspect with errors.Is/errors.As',
      'Pass `context.Context` as the first argument and honour cancellation everywhere',
      'Rely on `go vet`, race detection and table-driven tests in the same package'
    ],
    avoid: [
      'Comparing error strings instead of sentinel values',
      'Starting goroutines without a lifecycle owner and a shutdown path',
      'Holding locks while calling into I/O or another package'
    ],
    verify: [
      '`go vet ./...` and `go test -race ./...` pass',
      'No leaked goroutines after the new code path completes',
      'Exported API changes documented in the package comment'
    ],
    summary: 'Idiomatic Go service rules for AI agents: wrapped errors, context discipline and race-tested concurrency.',
    keywords: 'golang agent rules, go error handling ai prompt, clean code guidelines'
  },
  java: {
    do: [
      'Keep constructors and DTOs immutable; prefer records where the language version allows',
      'Wire dependencies through the container, never through static singletons',
      'Make every REST boundary explicitly validate its input'
    ],
    avoid: [
      'Field injection or hidden static state in services',
      'Swallowing exceptions in catch blocks with an empty body',
      'N+1 query patterns hidden inside entity mappings'
    ],
    verify: [
      'Unit and slice tests pass; integration tests run against a real or containerised datastore',
      'No new deprecation warnings from the compiler',
      'Transaction boundaries re-checked on any new write path'
    ],
    summary: 'Service-layer Java rules for AI agents: immutability, explicit wiring and validated request boundaries.',
    keywords: 'java agent rules, spring boot ai prompt, backend guidelines'
  },
  python: {
    do: [
      'Annotate every public function and validate boundary data with the project schema layer',
      'Use built-in generics (`list[str]`, `dict[str, int]`) on modern targets',
      'Keep I/O async all the way or sync all the way inside one module — never mixed implicitly'
    ],
    avoid: [
      'Bare `except:` blocks or catching Exception without re-raising context',
      'Mutable default arguments',
      'Untyped dictionaries passed between layers as an implicit protocol'
    ],
    verify: [
      'Type checker (mypy/pyright) passes with zero new suppressions',
      'Tests run in a clean virtual environment',
      'No secrets or environment values read at import time'
    ],
    summary: 'Strict typing and boundary-validation rules for Python services, tuned for AI code generation.',
    keywords: 'python agent rules, pydantic v2 ai prompt, fastapi typing rules'
  },
  node: {
    do: [
      'Validate every request body and query string at the handler boundary',
      'Centralise error handling in one middleware that maps typed errors to status codes',
      'Read configuration from the environment exactly once at startup'
    ],
    avoid: [
      'Blocking the event loop with synchronous fs or CPU-heavy work',
      'Catch-all `next(err)` used to hide programming mistakes',
      'Answering requests before all awaited side effects complete'
    ],
    verify: [
      'Integration tests cover the success and the failure branch of each new route',
      'No unhandled promise rejection warnings in the test output',
      'Graceful shutdown drains in-flight requests'
    ],
    summary: 'Node.js API rules for AI agents: validated boundaries, one error mapping and non-blocking I/O.',
    keywords: 'nodejs agent rules, express fastify ai prompt, api guidelines'
  },
  nestjs: {
    do: [
      'Keep controllers thin: transport concerns only, business logic in providers',
      'Register DTO validation pipes globally and declare the response shape explicitly',
      'Emit internal events through the module event bus instead of direct cross-module calls'
    ],
    avoid: [
      'Circular module imports patched with forwardRef',
      'Services that both query the database and format the HTTP response',
      'Guards duplicated per route when they belong at controller level'
    ],
    verify: [
      'e2e tests hit the real HTTP surface',
      'DI graph builds without circular dependency warnings',
      'Swagger/OpenAPI output regenerated for changed DTOs'
    ],
    summary: 'NestJS module and DI discipline for AI agents: thin controllers, validated DTOs and evented boundaries.',
    keywords: 'nestjs agent rules, typescript backend ai prompt, dto validation rules'
  },
  rust: {
    do: [
      'Model absence with Option and failure with Result rather than sentinels',
      'Keep ownership in mind first: borrow when reading, clone only with a measured reason',
      'Make every public type implement Debug and document panics explicitly'
    ],
    avoid: [
      '`unwrap()` on values that can legitimately be absent in production paths',
      'Blocking work inside async tasks without a dedicated blocking pool',
      'Unsafe blocks without a safety comment'
    ],
    verify: [
      '`cargo clippy -- -D warnings` and `cargo test` pass',
      'No new clippy allow attributes without a justification comment',
      'Error types implement std::error::Error with source()'
    ],
    summary: 'Rust rules for AI agents: Result/Option discipline, ownership-aware APIs and clippy-clean output.',
    keywords: 'rust agent rules, clippy ai prompt, systems programming guidelines'
  },
  php: {
    do: [
      'Read framework config from the environment with a generated config cache',
      'Type every method signature and return value',
      'Route all database access through the query builder or repository layer'
    ],
    avoid: [
      'Business logic inside blade templates or controllers',
      '`env()` calls outside config files',
      'Raw query strings assembled with untrusted concatenation'
    ],
    verify: [
      'Static analysis (PHPStan/Psalm) passes on the changed module',
      'Feature tests cover the new endpoint',
      'Migrations are reversible'
    ],
    summary: 'PHP service rules for AI agents: environment-sourced config, typed signatures and repository-scoped data access.',
    keywords: 'php agent rules, laravel ai prompt, backend coding guidelines'
  },
  databases: {
    do: [
      'Apply schema changes in expand/migrate/contract phases so old and new code co-exist',
      'Create indexes concurrently on live tables and verify lock behaviour before deploying',
      'Make every migration idempotent and reversible'
    ],
    avoid: [
      'Long table rewrites under a global lock during business hours',
      'Implicit N+1 patterns in ORM relations touched by the change',
      'Destructive column drops in the same release as the read code removal'
    ],
    verify: [
      'EXPLAIN on the hot queries shows no sequential scan regression',
      'Migration rehearsed on a production-size snapshot',
      'Rollback path executed at least once in staging'
    ],
    summary: 'Zero-downtime database schema rules for AI agents: expand/contract phases, concurrent index builds and rehearsed rollbacks.',
    keywords: 'database migration rules, safe sql ai prompt, zero downtime schema'
  },
  cache: {
    do: [
      'Give every key an explicit TTL and a documented invalidation owner',
      'Separate cache-aside reads from write-through paths deliberately',
      'Serialize cached values with a version prefix'
    ],
    avoid: [
      'Caching mutable values without an invalidation trigger',
      'Using the cache as the only source of truth',
      'Unbounded key cardinality derived from raw user input'
    ],
    verify: [
      'Cache hit ratio re-measured after the change',
      'Cold-start behaviour produces correct results, not empty pages',
      'Stampede protection tested under concurrent misses'
    ],
    summary: 'Cache design rules for AI agents: explicit TTLs, versioned keys and stampede-safe misses.',
    keywords: 'redis agent rules, caching ai prompt, invalidation guidelines'
  },
  docker: {
    do: [
      'Use multi-stage builds and copy only runtime artifacts into the final image',
      'Run as a non-root user and pin base images by digest for reproducibility',
      'Mount secrets at runtime instead of baking them into layers'
    ],
    avoid: [
      '`latest` tags in production deployments',
      'Build credentials present in intermediate layers',
      'Running the application as PID 1 without a signal-aware entrypoint'
    ],
    verify: [
      'Image scanned and no new critical CVEs introduced',
      'Container exits cleanly on SIGTERM within the grace period',
      'Final image size compared against the previous build'
    ],
    summary: 'Production Dockerfile rules for AI agents: minimal multi-stage images, non-root runtime and runtime secrets.',
    keywords: 'docker agent rules, dockerfile ai prompt, container security guidelines'
  },
  ci: {
    do: [
      'Make pipeline stages fail fast: format, lint, typecheck, test, build',
      'Pin action versions by commit SHA for anything touching credentials',
      'Cache dependencies keyed by the lockfile hash'
    ],
    avoid: [
      'Secrets echoed into job logs or issues',
      'Pipelines that only run on the default branch',
      'Artifacts built twice with different toolchains across jobs'
    ],
    verify: [
      'Pipeline runtime measured; long jobs identified',
      'Required checks are enforced on merges',
      'Rollback job executed once against a real environment'
    ],
    summary: 'CI/CD pipeline rules for AI agents: fail-fast stages, pinned actions and reproducible artifacts.',
    keywords: 'github actions rules, ci pipeline ai prompt, devops guidelines'
  },
  observability: {
    do: [
      'Emit structured logs with correlation ids connecting request, job and outbound call',
      'Use histogram metrics for latency and counters for outcomes',
      'Alert on symptoms (error rate, saturation) rather than causes'
    ],
    avoid: [
      'Logging secrets, tokens or full personal payloads',
      'Cardinality bombs in metric labels (user ids, raw paths)',
      'Dashboards without an owner or documented decision threshold'
    ],
    verify: [
      'The new code path is visible in logs end-to-end',
      'Dashboard panel added or updated to match the new metric',
      'Alert routing tested once end-to-end'
    ],
    summary: 'Observability rules for AI agents: correlation across logs and traces, safe metric labels and symptom-based alerts.',
    keywords: 'observability agent rules, structured logging ai prompt, sre guidelines'
  },
  security: {
    do: [
      'Treat model and tool output as untrusted input; isolate it with explicit delimiters',
      'Authorise every tool call server-side against the authenticated principal',
      'Keep system instructions out of user-controlled prompt regions'
    ],
    avoid: [
      'Concatenating raw user input into instruction text',
      'Executing shell strings generated by a model',
      'Trusting client-side role claims for privilege decisions'
    ],
    verify: [
      'Injection cases added to the adversarial test corpus',
      'Tool allow-lists reviewed; new tools default to deny',
      'Secrets scanned in output before responding'
    ],
    summary: 'AI agent security rules: untrusted-data isolation, server-side authorisation and deny-by-default tooling.',
    keywords: 'prompt injection defense rules, ai agent security guidelines, agent security'
  },
  testing: {
    do: [
      'Write tests against user-visible behaviour, not private implementation details',
      'Mock at network or process boundaries rather than inside your own modules',
      'Keep every test independent and deterministic'
    ],
    avoid: [
      'Brittle spies on internal call sequences',
      'Shared mutable fixtures across concurrent suites',
      'Sleeping for fixed durations to wait on async work'
    ],
    verify: [
      'Suite passes in random order and with concurrency enabled',
      'Coverage on the changed module did not drop',
      'Flaky tests reported rather than retried silently'
    ],
    summary: 'Testing discipline for AI agents: behaviour-first assertions, boundary mocks and deterministic suites.',
    keywords: 'testing agent rules, unit test ai prompt, testing guidelines'
  },
  iac: {
    do: [
      'State remote backends with locking enabled from the first apply',
      'Keep environments as separate state roots, never as directory copies of prod',
      'Review the plan output before any apply that touches stateful resources'
    ],
    avoid: [
      'Manual console changes that drift from state',
      'Shared state files across teams without locks',
      'Destroy-and-recreate for resources that hold data'
    ],
    verify: [
      '`plan` shows only the intended changes',
      'Policy checks (tags, encryption, public exposure) pass',
      'Rollback path for stateful resources documented'
    ],
    summary: 'Infrastructure-as-code rules for AI agents: locked remote state, reviewed plans and no drift by console.',
    keywords: 'terraform agent rules, iac ai prompt, infrastructure guidelines'
  },
  infra: {
    do: [
      'Bootstrap a host with a single idempotent script or image, not interactive steps',
      'Expose the smallest possible port surface and pin TLS configuration',
      'Keep runtime configuration in versioned files under the operator account'
    ],
    avoid: [
      'Password logins on public SSH endpoints',
      'Ad-hoc firewall openings that are never reverted',
      'Configuration edited in place without a backup copy'
    ],
    verify: [
      'Rebuild the host from the bootstrap path at least once',
      'Port scan matches the intended surface',
      'Backups restored successfully into a scratch environment'
    ],
    summary: 'Server bootstrap rules for AI agents: idempotent setup, minimal port surface and versioned runtime config.',
    keywords: 'server setup agent rules, vps provisioning ai prompt, ops guidelines'
  },
  webServing: {
    do: [
      'Terminate TLS with automatic certificate management and renewals proven to work',
      'Serve precompressed static assets with long-lived cache headers and hashed names',
      'Keep one reverse proxy as the single ingress owner of port 443'
    ],
    avoid: [
      'Manual certificate installs with no renewal reminder',
      'Cache headers that let stale HTML survive deploys',
      'Configuration snippets copied without matching the proxy version'
    ],
    verify: [
      'Certificate chain and expiry verified from an external vantage point',
      'Cache headers inspected on HTML and on hashed assets',
      'Proxy configuration validated before reload, with rollback ready'
    ],
    summary: 'Web serving and TLS termination rules for AI agents: automated certificates, compressible static delivery and single ingress ownership.',
    keywords: 'caddy nginx rules, tls termination ai prompt, static hosting guidelines'
  },
  mobileInfra: {
    do: [
      'Register applink/universal-link files with the platform-specific content types',
      'Serve association files from the production domain, never from a staging host',
      'Keep signing keys in the platform store, referenced by the build system'
    ],
    avoid: [
      'Hardcoding bundle identifiers across build flavours',
      'Testing deep links only through the debug scheme',
      'Changing identifiers after release without a migration story'
    ],
    verify: [
      'Association file fetch validated with the platform validator tooling',
      'Deep links opened from an external app on a real device',
      'Release build signed with the production key'
    ],
    summary: 'Mobile release infrastructure rules for AI agents: association files, signing hygiene and identifier discipline.',
    keywords: 'mobile release rules, applink universal link ai prompt, signing guidelines'
  },
  data: {
    do: [
      'Version datasets and pipelines together so a model and its inputs are traceable',
      'Validate schema and null-rate drift on every ingestion run',
      'Write idempotent transformations that can be re-run safely'
    ],
    avoid: [
      'Silent schema drift between source and warehouse',
      'Pipelines that mutate the raw layer in place',
      'Dashboards built directly on non-validated raw tables'
    ],
    verify: [
      'Row counts and key uniqueness compared against the previous run',
      'Backfill path tested on a partition',
      'Lineage graph updated for the new source'
    ],
    summary: 'Data pipeline rules for AI agents: versioned pipelines, drift validation and re-runnable transformations.',
    keywords: 'data pipeline agent rules, etl ai prompt, analytics guidelines'
  },
  shell: {
    do: [
      'Start every script with strict mode (`set -euo pipefail`) and quote all expansions',
      'Fail with an actionable message and a non-zero exit code',
      'Log to stderr so stdout stays machine-parseable'
    ],
    avoid: [
      'Word-splitting unquoted variables',
      'Assuming a working directory or an interactive shell',
      'Destructive commands without a verified absolute target path'
    ],
    verify: [
      'Script run twice end-to-end: second run must be a no-op',
      'Interrupted run leaves no partial state',
      'ShellCheck clean or deviations annotated'
    ],
    summary: 'Shell automation rules for AI agents: strict mode, quoted expansions and idempotent reruns.',
    keywords: 'bash agent rules, shell script ai prompt, automation guidelines'
  },
  langCore: {
    do: [
      'Write the idiom that the language library authors themselves would write',
      'Keep public APIs documented at the point of declaration',
      'Cover the error paths with tests, not only the happy path'
    ],
    avoid: [
      'Porting patterns from another language that fight the runtime',
      'Global mutable state used as an implicit dependency channel',
      'Silent fallbacks that hide configuration mistakes'
    ],
    verify: [
      'Compiler/interpreter warnings treated as errors for new code',
      'Test suite passes on the minimum supported language version',
      'Public API diff reviewed for accidental surface growth'
    ],
    summary: 'Language-core coding rules that keep AI-generated code idiomatic to its runtime.',
    keywords: 'language idiom rules, clean code ai prompt, agent guidelines'
  },
  netTooling: {
    do: [
      'Parse structured output (XML/JSON) rather than grepping human-readable text',
      'Derive every input value from the environment instead of hardcoding hosts or ports',
      'Log the exact command and arguments at debug level for reproducibility'
    ],
    avoid: [
      'Destructive actions without a dry-run mode',
      'Assuming elevated privileges or a specific OS package layout',
      'Bypassing the tool success/failure exit status'
    ],
    verify: [
      'Dry-run output reviewed before a real execution',
      'Tool version pinned and behaviour re-validated after upgrades',
      'Failure path returns a clear diagnostic'
    ],
    summary: 'Networking tooling rules for AI agents: structured output parsing, environment-derived inputs and dry-run first.',
    keywords: 'network tooling rules, cli ai prompt, ops guidelines'
  }
};

/* ----------------------------------------------------------------------------
 * 2. Stack + concept catalog (expanded into ~300 pages).
 * ------------------------------------------------------------------------- */

// slug, name, category (canonical), rules, do/avoid/verify overrides slice
const STACKS = [
  // --- 语言与基础运行时 ---
  ['go-error-handling', 'Go', 'lang', 'go', 'Idiomatic Go 1.22+ error handling — wrapped errors, errors.Is/As and context propagation'],
  ['typescript-strict-mode', 'TypeScript', 'lang', 'js', 'TypeScript strict-mode delivery rules: exhaustive handling and narrowed unknown types'],
  ['rust-ownership', 'Rust', 'lang', 'rust', 'Rust ownership-aware rules: Result/Option modelling and clippy-clean output'],
  ['python-typing', 'Python', 'lang', 'python', 'Python typing discipline with builtin generics and boundary validation'],
  ['java-records', 'Java', 'lang', 'java', 'Java record-first service rules: immutable DTOs and explicit dependency wiring'],
  ['kotlin-coroutines', 'Kotlin', 'lang', 'langCore', 'Kotlin coroutine rules: structured concurrency and cancellation-safe scopes'],
  ['swift-concurrency', 'Swift', 'lang', 'langCore', 'Swift structured-concurrency rules: actor isolation and Sendable boundaries'],
  ['cpp-modern', 'C++', 'lang', 'langCore', 'Modern C++ rules: RAII ownership, explicit lifetimes and warning-free builds'],
  ['csharp-async', 'C#', 'lang', 'langCore', 'C# async rules: no fire-and-forget tasks and explicit cancellation tokens'],
  ['elixir-otp', 'Elixir', 'lang', 'langCore', 'Elixir/OTP rules: supervised processes and crash-only design'],
  ['nodejs-async', 'Node.js', 'backend', 'node', 'Node.js async rules: validated boundaries, non-blocking I/O and graceful shutdown'],
  ['bun-runtime', 'Bun', 'runtime', 'node', 'Bun runtime rules: compatibility checks against Node APIs and native module gaps'],
  ['deno-fresh', 'Deno', 'runtime', 'node', 'Deno server rules: explicit import permissions and pinned dependencies'],
  ['php-laravel', 'PHP', 'lang', 'php', 'PHP/Laravel rules: environment-sourced config and typed service signatures'],

  // --- 前端框架与 UI ---
  ['react-19', 'React', 'frontend', 'react', 'React 19 delivery rules: pure render, server actions and stable list identity'],
  ['nextjs-15', 'Next.js', 'frontend', 'frontendBuild', 'Next.js 15 App Router rules: async cookies/headers and server/client boundary discipline'],
  ['nuxt-3', 'Nuxt', 'frontend', 'frontendBuild', 'Nuxt 3 rules: data fetching composables and SSR-safe state'],
  ['vue-3', 'Vue', 'frontend', 'react', 'Vue 3 Composition API rules: pure computed state and typed props'],
  ['svelte-5', 'Svelte', 'frontend', 'react', 'Svelte 5 rules: runes-based reactivity and effect discipline'],
  ['solid-js', 'Solid', 'frontend', 'react', 'Solid.js rules: fine-grained reactivity without dependency-array leakage'],
  ['angular-18', 'Angular', 'frontend', 'react', 'Angular rules: standalone components, typed forms and OnPush rendering'],
  ['astro-5', 'Astro', 'frontend', 'frontendBuild', 'Astro rules: islands architecture and zero-JS-by-default pages'],
  ['remix-2', 'Remix', 'frontend', 'frontendBuild', 'Remix rules: loader/action data flow and progressive enhancement'],
  ['tailwind-v4', 'Tailwind CSS', 'styling', 'frontendBuild', 'Tailwind CSS v4 rules: CSS-first configuration and @theme tokens'],
  ['css-modules-vs-atomic', 'CSS Architecture', 'styling', 'frontendBuild', 'CSS architecture rules: atomic-first with explicit component overrides'],
  ['design-tokens', 'Design Tokens', 'styling', 'frontendBuild', 'Design token rules: single source of truth exported to every platform'],
  ['i18n-frontend', 'i18n Frontend', 'frontend', 'frontendBuild', 'Frontend i18n rules: key-based catalogues and locale-aware formatting'],
  ['a11y-frontend', 'Accessibility', 'frontend', 'frontendBuild', 'Accessibility rules: semantic landmarks, focus order and aria hygiene'],
  ['state-management', 'State Management', 'frontend', 'react', 'Client state rules: server state vs UI state separation and cache ownership'],
  ['form-validation', 'Form Validation', 'frontend', 'js', 'Form rules: client feedback plus server-authoritative validation'],
  ['frontend-performance', 'Web Performance', 'frontend', 'frontendBuild', 'Web performance rules: measured budgets, route splitting and font loading'],
  ['web-components', 'Web Components', 'frontend', 'js', 'Web Component rules: shadow DOM encapsulation and upgrade-safe properties'],
  ['pwa-offline', 'PWA Offline', 'frontend', 'frontendBuild', 'PWA rules: cache versioning and update prompt instead of silent reload'],
  ['micro-frontend', 'Micro Frontends', 'frontend', 'frontendBuild', 'Micro-frontend rules: shared contract packages and independent deployability'],

  // --- 移动端 ---
  ['flutter-state', 'Flutter', 'mobile', 'mobile', 'Flutter rules: adapter-separated platform code and rebuild-scope discipline'],
  ['react-native', 'React Native', 'mobile', 'mobile', 'React Native rules: native module boundaries and release-mode measurement'],
  ['android-compose', 'Android Compose', 'mobile', 'mobile', 'Jetpack Compose rules: stateless composables and stable remember keys'],
  ['ios-swiftui', 'SwiftUI', 'mobile', 'mobile', 'SwiftUI rules: single source of truth state and MainActor UI updates'],
  ['harmony-arkts', 'HarmonyOS ArkTS', 'mobile', 'mobile', 'ArkTS rules: declarative state decorators and ability lifecycle handling'],
  ['miniprogram-wx', 'WeChat Mini Program', 'mobile', 'mobile', 'Mini Program rules: setData payload discipline and package-size budget'],
  ['flutter-performance', 'Flutter Performance', 'mobile', 'mobile', 'Flutter performance rules: frame budget profiling and const widget trees'],
  ['deep-link-mobile', 'Mobile Deep Links', 'mobile', 'mobileInfra', 'Deep link rules: association files, universal links and fallback routing'],
  ['mobile-release', 'Mobile Release', 'mobile', 'mobileInfra', 'Mobile release rules: signing hygiene, identifier stability and staged rollout'],

  // --- 后端框架 ---
  ['nestjs-modules', 'NestJS', 'backend', 'nestjs', 'NestJS rules: thin controllers, validated DTOs and evented module boundaries'],
  ['spring-boot', 'Spring Boot', 'backend', 'java', 'Spring Boot rules: constructor injection, transaction boundaries and validated input'],
  ['fastapi-services', 'FastAPI', 'backend', 'python', 'FastAPI rules: Pydantic boundary models and dependency-injected services'],
  ['django-orm', 'Django', 'backend', 'python', 'Django rules: queryset-level filtering and explicit select_related usage'],
  ['flask-blueprints', 'Flask', 'backend', 'python', 'Flask rules: blueprint-scoped config and application-factory wiring'],
  ['express-api', 'Express', 'backend', 'node', 'Express rules: one error middleware and validated request bodies'],
  ['gin-api', 'Gin', 'backend', 'go', 'Gin rules: handler-scoped error returns and validated binding'],
  ['grpc-services', 'gRPC', 'backend', 'go', 'gRPC rules: contract-first proto changes, deadlines and status codes'],
  ['graphql-api', 'GraphQL', 'backend', 'node', 'GraphQL rules: N+1-safe resolvers via loaders and persisted queries'],
  ['rest-api-design', 'REST API', 'api', 'node', 'REST design rules: resource naming, idempotent verbs and typed error envelopes'],
  ['openapi-contract', 'OpenAPI Contract', 'api', 'node', 'OpenAPI rules: spec-first changes and generated client parity in CI'],
  ['websocket-service', 'WebSocket', 'api', 'node', 'WebSocket rules: authenticated handshake, heartbeat and backpressure'],
  ['sse-streaming', 'SSE Streaming', 'api', 'node', 'SSE rules: bounded event size, heartbeat comments and reconnect semantics'],
  ['rbac-authz', 'RBAC Authorisation', 'security', 'security', 'Authorisation rules: server-side checks on every route and deny-by-default resources'],
  ['jwt-session', 'JWT & Sessions', 'security', 'security', 'Token rules: short-lived access tokens, rotating refresh and revocation lists'],
  ['rate-limiting', 'Rate Limiting', 'api', 'node', 'Rate limit rules: per-principal quotas and explicit 429 semantics'],

  // --- 数据与存储 ---
  ['postgres-migration', 'PostgreSQL', 'database', 'databases', 'Zero-downtime PostgreSQL rules: expand/contract phases and concurrent index builds'],
  ['mysql-innodb', 'MySQL', 'database', 'databases', 'MySQL rules: online DDL awareness, lock timeouts and reversible migrations'],
  ['redis-caching', 'Redis', 'database', 'cache', 'Redis rules: explicit TTLs, versioned keys and stampede-safe misses'],
  ['mongodb-schema', 'MongoDB', 'database', 'databases', 'MongoDB rules: explicit schema validators and index-backed query shapes'],
  ['clickhouse-analytics', 'ClickHouse', 'database', 'databases', 'ClickHouse rules: partition pruning, column ordering and batch inserts'],
  ['elasticsearch-index', 'Elasticsearch', 'database', 'databases', 'Elasticsearch rules: alias-based reindexing and mapping compatibility'],
  ['sqlite-local', 'SQLite', 'database', 'databases', 'SQLite rules: WAL mode, short transactions and explicit schema migrations'],
  ['prisma-orm', 'Prisma', 'database', 'databases', 'Prisma rules: reviewed migrations and explicit select projections'],
  ['drizzle-orm', 'Drizzle', 'database', 'databases', 'Drizzle rules: typed schema as source of truth and generated migration review'],
  ['redis-streams', 'Redis Streams', 'queue', 'cache', 'Stream rules: consumer groups, ack batching and trimming strategy'],
  ['kafka-topic', 'Kafka', 'queue', 'data', 'Kafka rules: idempotent producers, schema evolution and consumer lag budgets'],
  ['rabbitmq-queue', 'RabbitMQ', 'queue', 'data', 'RabbitMQ rules: durable queues, publisher confirms and dead-letter routing'],
  ['nats-messaging', 'NATS', 'queue', 'data', 'NATS rules: subject naming hierarchy and at-least-once handler idempotency'],
  ['event-sourcing', 'Event Sourcing', 'data', 'data', 'Event sourcing rules: append-only events, versioned payloads and replay safety'],
  ['etl-pipeline', 'ETL Pipelines', 'data', 'data', 'Pipeline rules: idempotent transforms, drift checks and lineage updates'],
  ['vector-search', 'Vector Search', 'ai', 'data', 'Vector search rules: chunking strategy, recall evaluation and index rebuild path'],
  ['data-warehouse', 'Data Warehouse', 'data', 'data', 'Warehouse rules: layered models, tested metrics and documented grain'],
  ['feature-store', 'Feature Store', 'ai', 'data', 'Feature store rules: point-in-time correctness and train/serve parity'],

  // --- 测试与质量 ---
  ['vitest-testing', 'Vitest', 'testing', 'testing', 'Vitest rules: behaviour-first assertions and deterministic concurrency'],
  ['jest-legacy', 'Jest', 'testing', 'testing', 'Jest rules: boundary mocks, isolated modules and no shared global state'],
  ['playwright-e2e', 'Playwright', 'testing', 'testing', 'Playwright rules: role-based selectors and network idempotency'],
  ['cypress-e2e', 'Cypress', 'testing', 'testing', 'Cypress rules: spec independence and explicit API seeding'],
  ['go-testing', 'Go Testing', 'testing', 'testing', 'Go testing rules: table-driven cases and race-detector runs'],
  ['pytest-fixtures', 'pytest', 'testing', 'testing', 'pytest rules: fixture scoping and no inter-test ordering assumptions'],
  ['test-data-fixtures', 'Test Data', 'testing', 'testing', 'Test data rules: factories over static blobs and generated determinism'],
  ['contract-testing', 'Contract Testing', 'testing', 'testing', 'Contract testing rules: provider verification in CI and versioned pacts'],
  ['mutation-testing', 'Mutation Testing', 'testing', 'testing', 'Mutation testing rules: target critical modules first and triage survivors'],
  ['load-testing', 'Load Testing', 'testing', 'testing', 'Load testing rules: modelled scenarios, ramp profile and recorded baselines'],
  ['static-analysis', 'Static Analysis', 'quality', 'js', 'Static analysis rules: treat warnings as errors for new code and justify exceptions'],
  ['code-review-checklist', 'Code Review', 'quality', 'js', 'Review rules: risk-first reading, bounded diffs and reproducible verification'],
  ['refactoring-guard', 'Refactoring', 'quality', 'js', 'Refactoring rules: characterisation tests before structural change'],
  ['legacy-modernisation', 'Legacy Modernisation', 'quality', 'js', 'Legacy rules: strangler-fig slices with a measurable seam'],
  ['error-budget', 'Error Budget', 'quality', 'observability', 'Reliability rules: error budgets gate feature work, not opinions'],

  // --- 基础设施与交付 ---
  ['docker-hardening', 'Docker', 'infra', 'docker', 'Production Dockerfile rules: minimal multi-stage images and non-root runtime'],
  ['docker-compose-stack', 'Docker Compose', 'infra', 'docker', 'Compose rules: explicit healthchecks, pinned images and network segmentation'],
  ['kubernetes-deploy', 'Kubernetes', 'infra', 'iac', 'Kubernetes rules: resource limits, readiness probes and rolling-update safety'],
  ['helm-chart', 'Helm', 'infra', 'iac', 'Helm rules: values schema validation and template-time guard rails'],
  ['terraform-module', 'Terraform', 'infra', 'iac', 'Terraform rules: locked remote state, reviewed plans and no console drift'],
  ['ansible-playbook', 'Ansible', 'infra', 'iac', 'Ansible rules: idempotent tasks, changed_when discipline and vaulted secrets'],
  ['github-actions', 'GitHub Actions', 'ci', 'ci', 'Actions rules: SHA-pinned actions, minimal permissions and cached lockfile builds'],
  ['gitlab-ci', 'GitLab CI', 'ci', 'ci', 'GitLab CI rules: stage fail-fast, protected variables and artifact reuse'],
  ['argocd-gitops', 'Argo CD', 'ci', 'ci', 'GitOps rules: declaration in git, drift alerts and sync-window awareness'],
  ['release-strategy', 'Release Strategy', 'ci', 'ci', 'Release rules: versioned artifacts, changelog automation and rollback rehearsal'],
  ['secrets-management', 'Secrets Management', 'security', 'security', 'Secret rules: runtime injection, rotation ownership and zero plaintext in git'],
  ['tls-automation', 'TLS Automation', 'infra', 'webServing', 'TLS rules: automated issuance, renewal monitoring and pinned protocol versions'],
  ['caddy-reverse-proxy', 'Caddy', 'infra', 'webServing', 'Caddy rules: automatic HTTPS, single 443 owner and validated config reloads'],
  ['nginx-config', 'Nginx', 'infra', 'webServing', 'Nginx rules: explicit includes, upstream health checks and cache-header discipline'],
  ['static-site-hosting', 'Static Hosting', 'infra', 'webServing', 'Static hosting rules: hashed assets, stale-HTML control and precompressed delivery'],
  ['cdn-caching', 'CDN & Caching', 'infra', 'webServing', 'CDN rules: cache-key design, purge ownership and origin shield'],
  ['object-storage', 'Object Storage', 'infra', 'infra', 'Object storage rules: private-by-default buckets and presigned URL lifetimes'],
  ['monitoring-alerts', 'Monitoring & Alerts', 'observability', 'observability', 'Alerting rules: symptom-based signals with an owner and a runbook'],
  ['structured-logging', 'Structured Logging', 'observability', 'observability', 'Logging rules: correlation ids, bounded fields and no personal payloads'],
  ['distributed-tracing', 'Distributed Tracing', 'observability', 'observability', 'Tracing rules: propagator consistency and cardinality-safe span names'],
  ['incident-runbook', 'Incident Runbook', 'observability', 'observability', 'Runbook rules: detection, mitigation and evidence capture per incident class'],
  ['cost-control', 'Cloud Cost Control', 'infra', 'infra', 'Cost rules: tagging every resource and reviewing idle capacity monthly'],

  // --- AI 智能体与组织 ---
  ['agent-skill-design', 'Agent Skill Design', 'ai', 'security', 'Skill design rules: narrow triggers, explicit boundaries and verifiable outputs'],
  ['agent-tool-calls', 'Agent Tool Calls', 'ai', 'security', 'Tool-call rules: server-side authorisation and deny-by-default allow-lists'],
  ['agent-memory', 'Agent Memory', 'ai', 'data', 'Memory rules: scoped retrieval, expiry and user-visible deletion'],
  ['rag-retrieval', 'RAG Retrieval', 'ai', 'data', 'RAG rules: citation-grade retrieval and evaluated recall before shipping'],
  ['llm-eval', 'LLM Evaluation', 'ai', 'testing', 'Eval rules: versioned prompt datasets and regression gates in CI'],
  ['prompt-injection-defense', 'Prompt Injection Defense', 'security', 'security', 'Injection defence rules: delimiter isolation and tool-output sanitisation'],
  ['model-serving', 'Model Serving', 'ai', 'infra', 'Model serving rules: pinned model revisions and measured latency budgets'],
  ['gpu-docker', 'GPU Containers', 'ai', 'docker', 'GPU container rules: driver compatibility checks and bounded device requests'],
  ['agent-observability', 'Agent Observability', 'ai', 'observability', 'Agent observability rules: per-step traces and reproducible session replay'],
  ['agent-guardrails', 'Agent Guardrails', 'ai', 'security', 'Guardrail rules: destructive actions require explicit confirmation'],
  ['coding-agent-rules', 'Coding Agent Rules', 'ai', 'js', 'Coding agent rules: version checks first, minimal diffs and verification before done'],
  ['skill-marketplace', 'Skill Marketplace', 'ai', 'security', 'Marketplace rules: signature verification and least-privilege installation'],
  ['cross-editor-sync', 'Cross-Editor Sync', 'ai', 'js', 'Rule sync rules: one canonical source compiled to every editor format'],

  // --- 团队工程规范 ---
  ['git-conventional-commits', 'Git Conventions', 'team', 'ci', 'Commit rules: conventional prefixes, scoped messages and revertible history'],
  ['branch-strategy', 'Branching', 'team', 'ci', 'Branching rules: short-lived branches and a single integration source of truth'],
  ['monorepo-tooling', 'Monorepo', 'team', 'ci', 'Monorepo rules: workspace boundaries, affected builds and lockfile discipline'],
  ['dependency-upgrade', 'Dependency Upgrades', 'team', 'ci', 'Upgrade rules: pinned versions, changelog review and staged rollout'],
  ['adr-process', 'ADR Process', 'team', 'js', 'ADR rules: one decision per record with explicit consequences'],
  ['local-dev-env', 'Local Dev Environment', 'team', 'shell', 'Dev environment rules: one command bootstrap and reproducible toolchains'],
  ['shell-automation', 'Shell Automation', 'tools', 'shell', 'Shell rules: strict mode, quoted expansions and idempotent reruns'],
  ['cli-tools', 'CLI Tooling', 'tools', 'netTooling', 'CLI rules: structured output, typed exit codes and dry-run modes'],
  ['makefile-tasks', 'Makefile Tasks', 'tools', 'shell', 'Makefile rules: explicit targets, .PHONY and help as the default goal'],
  ['mcp-integration', 'MCP Integration', 'ai', 'security', 'MCP rules: scoped server permissions and audited tool exposure'],

  // --- 场景概念（每个技术栈 × 常见概念，构成长尾页面）---
];

// 场景概念：会与 STACKS 中的核心技术栈组合，形成长尾页面
const CONCEPTS = [
  ['error-handling', 'Error Handling', '错误处理'],
  ['logging', 'Logging', '日志'],
  ['testing', 'Testing', '测试'],
  ['performance', 'Performance', '性能'],
  ['security', 'Security', '安全'],
  ['migration', 'Migration', '迁移'],
  ['refactor', 'Refactoring', '重构'],
  ['caching', 'Caching', '缓存'],
  ['observability', 'Observability', '可观测性'],
  ['ci-cd', 'CI/CD', '持续交付'],
  ['code-review', 'Code Review', '代码评审'],
  ['i18n', 'Localization', '国际化'],
  ['accessibility', 'Accessibility', '无障碍'],
  ['documentation', 'Documentation', '文档'],
  ['debugging', 'Debugging', '调试']
];

// 概念规则：覆盖 do/avoid/verify 时使用；未命中回退到栈自身规则
const CONCEPT_RULES = {
  'error-handling': {
    do: [
      'Classify failures once: expected (validation, not-found) vs unexpected (bugs, dependencies down)',
      'Return typed errors carrying a stable code plus human-readable context',
      'Map errors to user-visible outcomes at the outermost layer only'
    ],
    avoid: [
      'String matching on error messages to decide control flow',
      'Swallowing an error to keep the happy path green',
      'Leaking stack traces or internal identifiers to end users'
    ],
    summary: 'Error-handling rules for {name}: classification, typed codes and single-point mapping to user outcomes.'
  },
  logging: {
    do: [
      'Log structured key/value pairs, not interpolated prose',
      'Attach a correlation id shared by every hop of one request',
      'Log once at the failure boundary, not at every layer it passed through'
    ],
    avoid: [
      'Logging full payloads that may contain personal data',
      'Debug-level spam left enabled in production configuration',
      'Log statements as the only signal for a metric-worthy event'
    ],
    summary: 'Logging rules for {name}: structured fields, correlation ids and single-boundary failure logging.'
  },
  testing: {
    do: [
      'Test the smallest unit that carries the behaviour, then one end-to-end happy path',
      'Name tests after the behaviour, not after the function under test',
      'Keep fixtures explicit and local to the test that needs them'
    ],
    avoid: [
      'Asserting on private internals that will change with any refactor',
      'Fixed sleeps instead of condition waits',
      'Tests that depend on execution order or a shared mutable world'
    ],
    summary: 'Testing rules for {name}: behaviour-named cases, explicit fixtures and order-independent suites.'
  },
  performance: {
    do: [
      'Measure a baseline on realistic data before changing anything',
      'Fix the dominant cost first: network, then N+1 queries, then allocation',
      'Record the budget and the measurement method next to the code'
    ],
    avoid: [
      'Optimising code paths not visible in the profile',
      'Micro-benchmarks that ignore cold start and contention',
      'Trading correctness for speed without an explicit decision record'
    ],
    summary: 'Performance rules for {name}: baseline first, dominant-cost-first fixes and recorded budgets.'
  },
  security: {
    do: [
      'Validate and normalise every input at the boundary it enters the system',
      'Authorise on the server against the authenticated principal, never on client claims',
      'Keep secrets out of repositories, logs and error messages'
    ],
    avoid: [
      'Trusting headers or parameters that a client can set freely',
      'Disabling TLS verification or CSRF protection to unblock a test',
      'Wide-scope tokens with no expiry'
    ],
    summary: 'Security rules for {name}: boundary validation, server-side authorisation and zero secret leakage.'
  },
  migration: {
    do: [
      'Split every breaking change into expand, migrate and contract phases',
      'Make the migration idempotent so a re-run is a no-op',
      'Rehearse on a production-shaped copy and record the rollback path'
    ],
    avoid: [
      'Irreversible destructive steps in the same release as code removal',
      'Big-bang cutovers with no parallel running period',
      'Migrations that depend on manual console steps'
    ],
    summary: 'Migration rules for {name}: expand/contract phases, idempotent steps and rehearsed rollback.'
  },
  refactor: {
    do: [
      'Characterise current behaviour with tests before touching structure',
      'Keep refactor commits free of behaviour change and vice versa',
      'Extract one seam at a time and delete the old path in the same change'
    ],
    avoid: [
      'Rewriting and changing features in one unreviewable diff',
      'Leaving both old and new implementations alive indefinitely',
      'Refactoring code no requirement currently touches'
    ],
    summary: 'Refactoring rules for {name}: characterisation tests, behaviour-free diffs and seam-by-seam extraction.'
  },
  caching: {
    do: [
      'Name the invalidation owner for every cache entry',
      'Version cache keys so a deploy can invalidate without a purge',
      'Protect against stampedes with single-flight or jittered expiry'
    ],
    avoid: [
      'Caching data whose correctness depends on user-specific authorisation without scoping the key',
      'Infinite TTLs with no owner',
      'Treating the cache as durable storage'
    ],
    summary: 'Caching rules for {name}: explicit invalidation owners, versioned keys and stampede protection.'
  },
  observability: {
    do: [
      'Emit one trace per user intent and one span per external call',
      'Alert on symptoms that pages a human, not on causes that do',
      'Keep dashboards owned, dated and tied to a decision'
    ],
    avoid: [
      'High-cardinality labels (user id, raw path) in metrics',
      'Dashboards with no owner that nobody opens',
      'Alerts that fire on expected batch jobs'
    ],
    summary: 'Observability rules for {name}: intent-level traces, symptom-based alerts and owned dashboards.'
  },
  'ci-cd': {
    do: [
      'Fail fast: format, lint, typecheck, test, build — in that order',
      'Pin actions and base images by digest for anything touching credentials',
      'Keep one artifact promoted through environments instead of rebuilds'
    ],
    avoid: [
      'Secrets echoed into logs',
      'Pipelines only running on the default branch',
      'Deploy steps with no rollback button'
    ],
    summary: 'CI/CD rules for {name}: fail-fast stages, digest pinning and one promoted artifact.'
  },
  'code-review': {
    do: [
      'Read the diff risk-first: data changes, auth changes, then everything else',
      'Ask for reproducible verification instead of "looks good"',
      'Keep review requests under a few hundred lines where possible'
    ],
    avoid: [
      'Style debates that the formatter should settle',
      'Approving migrations without a rollback plan',
      'Rubber-stamping config changes that touch production'
    ],
    summary: 'Code-review rules for {name}: risk-first reading, reproducible verification and bounded diffs.'
  },
  i18n: {
    do: [
      'Route every user-visible string through the message catalogue',
      'Format dates, numbers and currency with the locale-aware APIs',
      'Keep pseudo-localisation enabled in development to catch truncation early'
    ],
    avoid: [
      'String concatenation to build sentences',
      'Assuming left-to-right layout or ASCII-only input',
      'Hardcoded plural rules'
    ],
    summary: 'Localisation rules for {name}: catalogue-only strings, locale-aware formatting and pseudo-locale testing.'
  },
  accessibility: {
    do: [
      'Use semantic elements before adding ARIA roles',
      'Verify keyboard order and focus return on every interactive change',
      'Maintain a 4.5:1 contrast ratio for body text in both themes'
    ],
    avoid: [
      'Click-handler divs with no keyboard equivalent',
      'Focus traps with no escape path',
      'Colour as the only carrier of meaning'
    ],
    summary: 'Accessibility rules for {name}: semantic-first markup, verified keyboard paths and contrast budgets.'
  },
  documentation: {
    do: [
      'Document decisions and invariants, not restatements of the code',
      'Keep runnable examples in the docs and test them in CI',
      'Date and version external-facing documents'
    ],
    avoid: [
      'Copy-pasted README sections that drift from the code',
      'Docs without an owner',
      'Silently dropping deprecated configuration from the guide'
    ],
    summary: 'Documentation rules for {name}: decision-level content, tested examples and versioned guides.'
  },
  debugging: {
    do: [
      'Reproduce with the smallest input that still fails',
      'Bisect by evidence: logs, traces, and a single hypothesis per step',
      'Write the regression test before fixing the cause'
    ],
    avoid: [
      'Changing several things at once to "see if it helps"',
      'Closing an issue on a flaky repro without a test',
      'Silencing the symptom instead of removing the cause'
    ],
    summary: 'Debugging rules for {name}: minimal reproduction, one hypothesis per step and a regression test before the fix.'
  }
};

// 长尾规模：概念位按"哈希可见性"过滤，约 2/15 的概念位处于可见状态，
// 与技术栈页合计约 374 篇（≥300 篇站点数据）。
// 新概念只需追加到 CONCEPTS，无需改动过滤逻辑即可自然进入站点。
const CONCEPT_VISIBILITY = 2;
const CONCEPT_FILTER = 15;

function hash32(input) {
  const str = String(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** 概念是否对某个技术栈"可见"：确定性哈希，保证多次构建结果一致 */
function conceptVisible(stackSlug, conceptId) {
  return hash32(stackSlug + '::' + conceptId) % CONCEPT_FILTER < CONCEPT_VISIBILITY;
}

// 每篇页面的中文应用侧语境（伪装站首页与页面均使用；避免机翻感）
const ZH_CONTEXT = {
  lang: '语言与基础运行时',
  frontend: '前端应用',
  styling: '样式与设计系统',
  backend: '后端服务',
  runtime: '运行时与任务',
  mobile: '移动应用',
  api: '接口与协议',
  database: '数据库与存储',
  queue: '消息与事件',
  data: '数据管道',
  testing: '测试与质量',
  quality: '质量与评审',
  infra: '基础设施与运维',
  ci: '交付流水线',
  observability: '监控与告警',
  security: '安全与权限',
  ai: 'AI 智能体',
  team: '团队规范',
  tools: '工具链'
};

/** 生成技术层文案（中文语境，用于站点入口与页面侧栏） */
function zhStackLine(name, category) {
  const ctx = ZH_CONTEXT[category] || '工程实践';
  return `${name} · ${ctx}`;
}

module.exports = {
  RULES,
  BASELINE,
  STACKS,
  CONCEPTS,
  CONCEPT_RULES,
  conceptVisible,
  hash32,
  ZH_CONTEXT,
  zhStackLine
};