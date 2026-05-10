# Test — Growing Pains

> Source: *Monolith to Microservices*, Sam Newman, Ch. 5
> Questions: 10 scenario-based

---

## Q1: Your organization has grown from 5 microservices to 35 over 18 months. Incident count has tripled, but nobody can determine which team should respond to alerts for about a dozen services. Diagnose the problem and propose a solution.

### Key Points (self-grade checklist)
- [ ] Identifies orphaned services as the core problem — services without clear ownership
- [ ] Recommends a service registry with mandatory metadata: owner team, repo, runbook, health checks
- [ ] Proposes a deployment gate: no service can deploy without a valid owner in the registry
- [ ] Mentions the System Operability Score (Financial Times model) as a health measure
- [ ] Notes this typically surfaces when original authors leave and collective memory fades

### Red Flags
- Suggesting a "shared on-call rotation" without fixing ownership
- Blaming the services rather than the organizational gap
- Not addressing prevention (only fixing current orphans)

### Reference Answer
This is the orphaned services problem — services that nobody owns, nobody understands, and alerts go unacknowledged. The immediate fix: audit all 35 services, assign explicit ownership for each (no exceptions), and populate a service registry with owner team, repository, runbook, and health check endpoints. Prevention: require a registered owner as a deployment gate — services cannot deploy without valid ownership metadata. Longer-term, adopt a System Operability Score: calculate health per service (team assigned, docs current, alerts configured, SLA defined). Services below threshold get flagged for remediation. This must be enforced continuously or orphans will re-accumulate.

---

## Q2: Team A deploys a "minor" change to their User Service — renaming a response field from `userName` to `username`. Three other services break in production. How did this happen, and what systemic changes prevent it?

### Key Points (self-grade checklist)
- [ ] Identifies this as a breaking change that crossed team boundaries without detection
- [ ] References Newman's rules: eliminate accidental breaks (explicit schemas), think twice (prefer additive changes), give consumers time
- [ ] Proposes consumer-driven contract tests (Pact) to catch breaking changes before deployment
- [ ] Recommends the expand-and-contract pattern: add `username`, keep `userName`, migrate consumers, then remove old field
- [ ] Notes that the more widely consumed an API, the more careful you must be

### Red Flags
- Blaming Team A without addressing the systemic gap (no contract tests, no schema validation)
- Suggesting lock-step deployments as the permanent solution
- Not distinguishing between within-team and cross-team API changes

### Reference Answer
This is a systemic failure, not just Team A's mistake. They had no mechanism to detect that renaming a field would break consumers. Systemic fixes: First, adopt explicit schemas (OpenAPI/Protobuf) for all cross-team APIs so contracts are machine-readable. Second, implement consumer-driven contract tests — each consumer defines what it expects, and the provider's CI pipeline verifies those contracts before deployment. Third, establish the expand-and-contract pattern as policy: add `username` alongside `userName`, notify consumers, wait for migration, then remove old field only after all consumers have updated. The broader principle: treat service APIs that cross team boundaries with the same care as public APIs.

---

## Q3: Your team has 45 microservices. A production incident occurs where users experience 30-second response times. The root cause turns out to be a degraded database in Service F (three hops away from the user-facing service). Your current monitoring only shows that Service A (the gateway) is slow. What observability improvements do you recommend?

### Key Points (self-grade checklist)
- [ ] Identifies the need for distributed tracing to follow requests across service boundaries
- [ ] Recommends correlation IDs assigned at the edge and propagated through all downstream calls
- [ ] Proposes the three pillars: log aggregation, distributed tracing (Jaeger/Zipkin/OpenTelemetry), and metrics/alerting
- [ ] Mentions that without correlation IDs, debugging means searching 45 services' logs manually
- [ ] Suggests synthetic transactions to proactively detect issues before users report them

### Red Flags
- Suggesting more dashboards without addressing tracing
- Not mentioning correlation IDs
- Proposing per-service monitoring without cross-service visibility

### Reference Answer
The fundamental gap is cross-service traceability. I would implement three things: First, correlation IDs — assign a unique ID at the gateway for every request and propagate it through all downstream calls. All logs tagged with the same ID let you trace the complete journey. Second, distributed tracing (OpenTelemetry + Jaeger) to visualize the request path and identify where latency accumulated. In this incident, the trace would immediately show Service F's database call taking 29 seconds. Third, per-service latency metrics with alerting — if Service F's P99 crosses a threshold, we are alerted before it cascades. Implement log aggregation first (it is the foundation), then add tracing and metrics incrementally.

---

## Q4: Your development team (30 engineers, 6 services) is experiencing severe slowdowns in local development. Running all 6 services locally requires 32GB RAM and takes 10 minutes to boot. Engineers are requesting more powerful machines. What do you do?

### Key Points (self-grade checklist)
- [ ] Identifies this as a developer experience growing pain proportional to service count
- [ ] Proposes tiered solutions: stub/mock downstream services for unit testing, selective local + remote for integration testing
- [ ] Mentions Docker Compose / Tilt as intermediate solutions (but acknowledges machine capacity limits)
- [ ] Emphasizes investing in developer platform tooling as the long-term answer
- [ ] Notes this will only get worse as services proliferate — must be addressed proactively

### Red Flags
- Simply buying bigger machines (treats symptom, not cause)
- Suggesting developers only work on one service at a time without integration testing
- Not recognizing this will worsen as service count grows

### Reference Answer
Bigger machines are a temporary patch — at 12 services this problem doubles again. I would implement a tiered development strategy: For unit testing, stub downstream services (fast, high-isolation). For integration testing, run your service locally but point at shared lightweight instances of dependencies (selective local + remote). Invest in developer platform tooling: one-command local setup that spins up only the services your feature touches plus mocks for everything else. Docker Compose with resource-limited containers works as an intermediate step. The long-term answer is a dedicated developer experience team that maintains the tooling, pre-built service images, and realistic lightweight mocks that boot in seconds.

---

## Q5: Three teams independently choose different database technologies: Team A picks PostgreSQL, Team B picks MongoDB, Team C picks DynamoDB. Each choice is locally rational. Your platform/ops team is overwhelmed. How do you introduce governance without killing team autonomy?

### Key Points (self-grade checklist)
- [ ] Identifies this as a global vs. local optimization problem
- [ ] Proposes a "golden path" / paved road: a default choice (e.g., PostgreSQL) with full platform support
- [ ] Allows deviations but with a cost: team owns operations for non-standard choices
- [ ] Recommends lightweight governance: architecture guild, ADRs, tech leads forum
- [ ] Distinguishes reversible decisions (framework choice) from irreversible ones (data store) — apply proportionate governance

### Red Flags
- Mandating a single database for all teams (destroys autonomy)
- Allowing unrestricted choice without any coordination (the current situation)
- Not addressing the operational burden on the platform team

### Reference Answer
This is classic global vs. local optimization. I would not mandate one database (that kills autonomy), but I would establish a golden path: "PostgreSQL is our supported default. If you choose it, you get managed provisioning, automated backups, monitoring dashboards, and on-call support from the platform team. If you choose something else, you own all of that yourself." This creates a strong incentive for the default while preserving freedom for teams with genuine specialized needs. Additionally, I would require an ADR (Architecture Decision Record) for non-standard choices — not to block them, but to ensure the team has thought through operational implications. Cross-cutting decisions get discussed in a tech leads forum, creating awareness without creating bottlenecks.

---

## Q6: You are seeing cascading failures: when your recommendation service slows down, the product listing page also degrades, which causes the homepage to time out. Users see blank pages. Design the resilience strategy.

### Key Points (self-grade checklist)
- [ ] Identifies the cascading failure pattern: slow downstream fills thread pools upstream, propagating failure
- [ ] Proposes timeouts (fail fast rather than accumulating blocked threads)
- [ ] Proposes circuit breakers (stop calling a failing service after N failures)
- [ ] Proposes bulkheads (separate thread pools per downstream dependency)
- [ ] Proposes fallbacks (degrade gracefully — show products without recommendations rather than a blank page)

### Red Flags
- Only suggesting "make the recommendation service faster"
- Not addressing the propagation mechanism (thread pool exhaustion)
- Proposing only one resilience pattern when multiple are needed in combination

### Reference Answer
This is a cascading failure. The recommendation service slows, product listing waits for it (consuming threads), product listing's thread pool fills, homepage waits for product listing and also fills. Fix with layered resilience: (1) Aggressive timeouts — product listing gives recommendation service 200ms, then moves on without recommendations. (2) Circuit breaker — after 5 consecutive timeouts, stop calling recommendations entirely for 30 seconds, returning a fallback (cached popular items). (3) Bulkheads — separate thread pools for the recommendation call so it cannot exhaust the pool used for core product data. (4) Fallback design — the page always renders with core data; recommendations are progressive enhancement. Users see products (slightly less personalized) rather than blank pages.

---

## Q7: Your organization just went through rapid growth — from 20 to 80 engineers in 12 months. Several teams have adopted "collective ownership" of services. You are noticing that people "punch holes" in service boundaries without understanding contracts. What ownership model do you recommend transitioning to?

### Key Points (self-grade checklist)
- [ ] Recommends transitioning from collective to strong ownership as developer count grows past ~20
- [ ] Explains strong ownership: one team owns a service, others contribute via PRs reviewed by the owning team
- [ ] Notes that collective ownership breaks down because new hires lack context about why contracts are shaped as they are
- [ ] Proposes the internal open-source model: contribute anywhere, but changes go through the owning team's review process
- [ ] Mentions that this preserves flexibility while maintaining quality gates

### Red Flags
- Keeping collective ownership for 80 engineers
- Proposing ownership so strict that cross-team contribution is impossible
- Not addressing the knowledge transfer problem for new hires

### Reference Answer
At 80 engineers, collective ownership is actively harmful — people modify service contracts without understanding the downstream implications because they lack the historical context. I recommend transitioning to strong ownership: each service has one assigned team that understands its contracts, invariants, and consumers. Other teams can contribute changes via pull requests that the owning team reviews. This is the internal open-source model — it preserves the ability for anyone to contribute (important for velocity) while ensuring changes go through people who understand the implications. Every service gets an explicit owner in the service registry. No exceptions, no orphans.

---

## Q8: Your QA team maintains a suite of 200 end-to-end tests that take 4 hours to run. They catch about 5 bugs per month but break from flakiness about 30 times per month. The team wants to add more end-to-end tests as you add services. Advise them.

### Key Points (self-grade checklist)
- [ ] Explains that broad-scope tests become exponentially harder in microservices (slow, flaky, unclear ownership)
- [ ] Recommends shifting investment toward consumer-driven contract tests (Pact, Spring Cloud Contract)
- [ ] Proposes reducing end-to-end tests to a small critical-path suite
- [ ] Mentions progressive delivery (canary, feature flags) as a complement to testing
- [ ] References the testing pyramid: more unit tests, more contract tests, fewer end-to-end tests

### Red Flags
- Agreeing to add more end-to-end tests
- Suggesting the fix is "make tests less flaky" without addressing the architectural mismatch
- Not offering contract tests as an alternative

### Reference Answer
Adding more end-to-end tests will make the problem exponentially worse. With N services, you need all services running correct versions simultaneously — this is expensive, slow, and inherently flaky. The signal-to-noise ratio is terrible (30 false breaks vs. 5 real catches per month). My recommendation: reduce end-to-end tests to a small critical-path suite (top 10 user journeys). Replace the rest with consumer-driven contract tests — each consumer defines its expectations, each provider verifies it meets them, without requiring both to run simultaneously. This gives you faster feedback, clearer ownership (consumer owns the test), and no flakiness from network or timing issues. Complement with progressive delivery in production (canary releases + observability).

---

## Q9: You are implementing monitoring for a new microservices platform. The CTO asks: "What is the single most important thing to set up first?" What do you recommend and why?

### Key Points (self-grade checklist)
- [ ] Recommends log aggregation as the first investment (Newman's top recommendation)
- [ ] Explains it is simple, immediately useful, and a litmus test for operational maturity
- [ ] Notes that without centralized logs, debugging any issue requires SSH-ing into multiple services
- [ ] Argues that if you cannot aggregate logs from a monolith, you are not ready for microservices
- [ ] Mentions this is the foundation that tracing and metrics build upon

### Red Flags
- Recommending a complex distributed tracing setup first
- Suggesting per-service dashboards without centralization
- Not connecting the choice to practical debugging scenarios

### Reference Answer
Log aggregation — hands down. Newman recommends implementing it before deploying your first microservice. Reasoning: when something goes wrong (and it will), the first thing you need is to understand what happened across multiple services. Without centralized logs, that means SSH-ing into N containers and searching independently. With centralized logs (ELK, Loki, Humio), you search once. It is also a litmus test: if your organization cannot centralize logs from one monolith, it is not operationally ready for the complexity of microservices. Log aggregation is the foundation — distributed tracing and metrics are built on top of it. Start here, add correlation IDs, then layer in tracing and dashboards.

---

## Q10: A principal engineer proposes running "game days" where the team intentionally kills services in production to test resilience. Your VP of engineering is nervous. How do you frame this to get buy-in and what safeguards do you put in place?

### Key Points (self-grade checklist)
- [ ] Frames it as proactive risk management: find weaknesses before customers do
- [ ] Proposes starting in non-production environments then graduating to production with controls
- [ ] Defines safeguards: limited blast radius (one service at a time), monitoring in place, immediate rollback capability, scheduled during business hours with team on standby
- [ ] References the principle that rare failures become common at scale — you need to practice recovery
- [ ] Connects to building a culture that treats failure as normal and invests in recovery

### Red Flags
- Proposing chaos engineering without any safeguards
- Dismissing the VP's concerns as irrational
- Suggesting this in place of basic resilience patterns (timeouts, circuit breakers)

### Reference Answer
I would frame this to the VP as: "We have two choices — discover our weaknesses when customers find them at 2 AM, or discover them on Tuesday at 10 AM when the team is ready." Safeguards to propose: (1) Start in staging — kill services there first and observe. (2) Graduate to production with limited blast radius: one service, one region, during business hours with full team monitoring. (3) Have automated rollback ready before starting. (4) Document findings and fix before the next game day. (5) Start with failures you already handle (service restart) before testing exotic failures (network partitions). This is not recklessness — it is deliberate practice. Netflix, Google, and Amazon all do this because at scale, rare failures are not rare. You want your team's muscle memory tested before the real incident.

---
