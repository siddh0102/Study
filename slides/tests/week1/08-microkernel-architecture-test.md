# Test — Microkernel (Plug-in) Architecture

> Source: *Fundamentals of Software Architecture*, Ch. 12
> Questions: 9 scenario-based

---

## Q1: You're architecting a tax calculation engine that must support 50 US states, each with different rules that change independently. Why is microkernel the right pattern here, and how would you structure the core vs. plug-ins?

### Key Points (self-grade checklist)
- [ ] "Same basic process, different rules per jurisdiction" is the textbook microkernel signal
- [ ] Core: the calculation framework (gross income → deductions → credits → tax owed workflow), the plug-in registry, shared data models
- [ ] Plug-ins: each state's specific rules (deductions, rates, exemptions, credits) — independent, deployable separately
- [ ] New state = new plug-in, zero core changes. Rule change in California = update one plug-in, no other state affected
- [ ] The 5-star evolutionary rating means adding New York City local tax rules is a plug-in addition, not a system rebuild

### Red Flags
- Proposing one monolithic rules engine with all 50 states' logic interleaved
- Proposing 50 separate microservices for what's fundamentally a variation problem
- Not identifying the stable core (calculation framework) vs. the variable part (jurisdiction rules)

### Reference Answer
Microkernel is ideal because the problem is "one stable process with N independent variations." The core system owns the tax calculation workflow (compute gross income, apply deductions, apply credits, determine liability) and the plug-in registry. Each state is a plug-in implementing a standard contract (IStateTaxRules) with methods like `getDeductions()`, `getCredits()`, `calculateLiability()`. The core asks the registry "what plug-in handles jurisdiction=California?" and delegates. Benefits: adding a new state (or municipality) is adding a plug-in with zero core changes. When California changes its tax brackets, only the California plug-in is updated and redeployed. The 50 states are isolated from each other — a bug in the Ohio plug-in cannot affect Texas calculations.

---

## Q2: A plug-in in your microkernel system needs to access data from another plug-in's domain. The developer wants to add a direct dependency between plug-ins. Why is this problematic, and what alternatives exist?

### Key Points (self-grade checklist)
- [ ] Plug-in independence is the architecture's foundation — plug-ins must not know about each other
- [ ] Direct plug-in-to-plug-in dependency creates a coupling web that defeats the architecture's purpose
- [ ] Alternative 1: the core mediates — Plug-in A asks the core for data, core retrieves it from Plug-in B
- [ ] Alternative 2: shared data model in the core that both plug-ins can access through the core's API
- [ ] Alternative 3: if this pattern is common, the architecture may be wrong — consider service-based or event-driven

### Red Flags
- Allowing direct plug-in dependencies without recognizing it breaks the pattern
- Not offering alternatives to direct coupling
- Not recognizing that widespread inter-plug-in communication signals the wrong architecture choice

### Reference Answer
Direct plug-in-to-plug-in dependencies destroy the architecture's core value proposition: independent evolution. If Plug-in A depends on Plug-in B, you can't modify B without considering A's contract, can't deploy A without B being available, and can't reason about A in isolation. Alternatives: (1) The core mediates — Plug-in A requests data through the core's API, and the core retrieves it from Plug-in B (both plug-ins only know the core's interface). (2) Shared data model owned by the core — data both need lives in the core, accessible via the core's API. (3) If many plug-ins need to interact, this signals the problem may not fit microkernel — consider event-driven (plug-ins react to events) or service-based (where inter-service communication is expected and managed).

---

## Q3: Your microkernel system uses in-process plug-ins (loaded as JARs). A third-party plug-in has a memory leak that crashes the entire application. How do you address this architecturally?

### Key Points (self-grade checklist)
- [ ] In-process plug-ins share a crash domain — one buggy plug-in takes down everything
- [ ] This is the fundamental trade-off of in-process: fast (nanosecond calls) but no fault isolation
- [ ] Option 1: move to out-of-process plug-ins (separate process per plug-in) for fault isolation
- [ ] Option 2: sandbox with resource limits (thread pools, memory limits per plug-in) — partial isolation in-process
- [ ] Option 3: adapter pattern for third-party plug-ins — wrap in a process boundary with health monitoring

### Red Flags
- Suggesting "just fix the memory leak" without addressing the architectural vulnerability
- Not recognizing the in-process vs. out-of-process trade-off
- Proposing to move ALL plug-ins out-of-process when only untrusted ones need isolation

### Reference Answer
This exposes the core trade-off of in-process plug-ins: speed (nanosecond calls, shared memory) at the cost of isolation (shared crash domain). For third-party plug-ins you can't fully trust, I'd move them out-of-process: run each in its own container/process with resource limits (memory cap, CPU quota), connected to the core via REST or gRPC. If the third-party plug-in leaks memory, it hits its container limit and gets restarted — the core stays healthy. For trusted first-party plug-ins, keep them in-process for performance. This creates a tiered isolation model: first-party plug-ins get speed (in-process), third-party plug-ins get safety (out-of-process with the adapter pattern translating between the core's contract and the external interface).

---

## Q4: Your team is building a claims processing system. The product owner says "the core workflow changes every quarter based on new regulations." Is microkernel still appropriate? What questions would you ask to determine this?

### Key Points (self-grade checklist)
- [ ] Microkernel assumes the CORE is stable — if the core changes frequently, plug-ins break repeatedly
- [ ] Key question: is it really the core (workflow structure) changing, or the rules within each step (plug-in territory)?
- [ ] If "core changes" means "new steps in the workflow," consider pipeline architecture instead
- [ ] If "core changes" means "the rules within existing steps change," that's plug-in territory — microkernel still works
- [ ] Distinguish between workflow topology changes (core) and business rule changes (plug-ins)

### Red Flags
- Immediately accepting or rejecting microkernel without probing what "core changes" means
- Not recognizing that core instability is a disqualifying condition for microkernel
- Conflating rule changes with structural changes

### Reference Answer
I'd probe: "When you say the workflow changes, do you mean the steps change (we add/remove/reorder processing stages), or the rules within each step change (what constitutes a valid claim, how we calculate payout)?" If it's rules within steps — microkernel is perfect. The workflow (core) stays stable while jurisdiction-specific or regulation-specific rules are plug-ins that update quarterly. If it's the workflow itself (new steps, different ordering, new routing logic) — the core is unstable, which violates microkernel's fundamental assumption. In that case, consider pipeline architecture (easily reorderable steps) or a workflow engine that treats the process definition as configuration rather than code. Microkernel only works when the core is the stable part.

---

## Q5: You're designing a plug-in registry for a system that needs to support hot-loading new plug-ins at runtime without restart. What are the architectural considerations, and where might you draw the line?

### Key Points (self-grade checklist)
- [ ] Hot-loading adds complexity: class loading issues, state management during transition, contract compatibility verification
- [ ] Registry must handle: discovery (find new plug-ins), validation (verify contract compatibility), lifecycle (start/stop/health)
- [ ] Need versioning strategy: can two versions of the same plug-in coexist? How do you drain traffic from old version?
- [ ] In-process hot-loading is harder (class loader issues in JVM, DLL loading) vs. out-of-process (just start new container, route traffic)
- [ ] Draw the line: if hot-loading requires distributed coordination across a cluster, you've outgrown microkernel — go service-based

### Red Flags
- Treating hot-loading as trivial ("just load the new JAR")
- Not considering version compatibility and contract validation
- Not recognizing that distributed hot-loading with coordination pushes toward service-based architecture

### Reference Answer
Hot-loading requirements significantly impact the registry design. Considerations: (1) Contract validation — the registry must verify that a new plug-in implements the expected interface version before activation. (2) State management — if the plug-in holds state, you need a drain/handoff strategy. (3) Versioning — define whether old and new versions coexist briefly (canary) or switch atomically. (4) Health checking — the registry monitors plug-in health and can deactivate failing plug-ins. For in-process, this means custom class-loaders (complex, fragile in JVM). For out-of-process, this is essentially container orchestration — spin up new container, health check it, route traffic, terminate old one. The line: if you need coordinated hot-loading across a cluster of instances, you've effectively built service discovery and deployment orchestration — at which point you're doing service-based architecture with extra steps. Adopt that explicitly.

---

## Q6: Your IDE-like application (microkernel) has 200 plug-ins. Users report that startup is slow because all plug-ins initialize at launch. How do you solve this architecturally?

### Key Points (self-grade checklist)
- [ ] Lazy loading: initialize plug-ins on first use rather than at startup
- [ ] The plug-in registry supports this: register metadata (name, contract, dependencies) eagerly, instantiate lazily
- [ ] Categorize plug-ins: essential (load at startup — core language support) vs. optional (load on demand — rarely-used tools)
- [ ] Progressive loading: background-initialize plug-ins after the UI is responsive (user perceives fast startup)
- [ ] The registry becomes a two-phase system: lightweight registration (fast) followed by full initialization (deferred)

### Red Flags
- Suggesting to reduce the number of plug-ins as the solution
- Not recognizing that lazy loading is the standard pattern for this problem
- Treating all 200 plug-ins as equal priority for startup

### Reference Answer
Lazy initialization is the standard solution. The registry registers all 200 plug-ins at startup (reading metadata from config — fast, no code execution), but only instantiates them when first invoked. Implementation: (1) At startup, the registry reads plug-in manifests (name, contract, trigger conditions) — milliseconds per plug-in. (2) When the user performs an action that requires a plug-in (opens a Python file, clicks "Git blame"), the registry instantiates that plug-in on demand. (3) For essential plug-ins (syntax highlighting for the main language), initialize immediately but in a background thread after the UI is responsive. The user sees a fast startup, and plug-ins warm up transparently. VS Code does exactly this — extensions load on activation events, not on startup.

---

## Q7: A legacy insurance system processes claims through a COBOL-based rules engine with 500+ rules hardcoded in the source. You want to modernize this as a microkernel. Describe your migration strategy.

### Key Points (self-grade checklist)
- [ ] Step 1: identify the implicit core/plug-in boundary in the existing code (workflow vs. rules)
- [ ] Step 2: define an explicit interface contract that rule plug-ins must implement
- [ ] Step 3: rebuild the core on modern technology (orchestration framework)
- [ ] Step 4: wrap existing COBOL rules as plug-ins behind the new contract (adapter pattern)
- [ ] Step 5: incrementally rewrite individual rule plug-ins while the system continues running with COBOL wrappers

### Red Flags
- Proposing to rewrite all 500 rules simultaneously (big bang)
- Not identifying the adapter pattern as the bridge between legacy rules and the new contract
- Skipping the "identify the boundary" step and jumping to technology decisions

### Reference Answer
The migration has five phases: (1) Identify the implicit boundary — separate workflow logic (step sequencing, routing, exception handling) from rule logic (specific calculations, validations, eligibility checks). (2) Define the contract — create an explicit interface (IRulePlugin) with methods like `evaluate(claim)`, `applies(jurisdiction)`, `priority()`. (3) Build the modern core — implement the workflow orchestration on modern tech (Java/Python), with a registry that dispatches to plug-ins by rule type and jurisdiction. (4) Wrap COBOL rules — use the adapter pattern to expose each COBOL rule (or group of related rules) through the new interface, possibly via a thin REST/gRPC layer calling the mainframe. (5) Incrementally rewrite — replace COBOL-wrapped plug-ins one at a time with native implementations, validating output matches before cutover. The system runs throughout — legacy plug-ins and modern plug-ins coexist behind the same interface.

---

## Q8: Your microkernel scores 1-star on scalability. A business stakeholder says "We need to handle 10x more throughput for the tax filing season peak." How do you address this limitation without abandoning the architecture?

### Key Points (self-grade checklist)
- [ ] The 1-star scalability refers to the default (in-process, single-instance) deployment model
- [ ] Option 1: scale the entire microkernel instance horizontally (multiple instances behind a load balancer) — simple but may not solve plug-in-specific bottlenecks
- [ ] Option 2: move to the out-of-process plug-in variant — hot plug-ins become independent services that scale independently
- [ ] Option 3: hybrid — keep simple plug-ins in-process, extract the performance-critical plug-ins as scaled-out services
- [ ] Acknowledge that pushing toward out-of-process plug-ins is essentially evolving toward service-based architecture

### Red Flags
- Saying "microkernel can't scale, switch to microservices" without exploring options
- Not recognizing that the out-of-process variant enables independent scaling
- Ignoring the cost/complexity trade-off of each scaling approach

### Reference Answer
The 1-star scalability assumes in-process deployment. For 10x seasonal peak, I have options: (1) Horizontal scaling of the whole application — run 10 instances behind a load balancer. This works if the bottleneck is evenly distributed across plug-ins. (2) If specific plug-ins are the bottleneck (California tax calculations are the heaviest), move those to out-of-process deployment — run them as independent services that scale to 50 instances during filing season while others stay at 2. (3) For the seasonal nature specifically — containerize and use auto-scaling. The architecture evolves: simple plug-ins stay in-process for speed; heavy-compute plug-ins become out-of-process services with independent scaling. This is an intentional evolution toward service-based architecture for the components that need it.

---

## Q9: You're comparing microkernel vs. microservices for a system with customer-specific customizations (100 customers, each with slightly different business rules). Which do you recommend and why?

### Key Points (self-grade checklist)
- [ ] Microkernel fits: "stable core with customer-specific variations" is the exact use case
- [ ] Microservices would mean 100 separate services — massive operational overhead for a variation problem
- [ ] Microkernel gives 5-star evolutionary (add customer = add plug-in) vs. microservices' operational cost for each new customer
- [ ] The key question: do customers need independent scaling/availability, or just independent rules?
- [ ] If just rules differ → microkernel. If each customer needs different SLAs → separate deployments (closer to multi-tenant microservices)

### Red Flags
- Defaulting to microservices without recognizing this is a variation problem, not a decomposition problem
- Not distinguishing between "different rules" and "different operational requirements"
- Ignoring the operational cost of managing 100 services vs. 100 plug-ins

### Reference Answer
Microkernel, decisively. This is a variation problem (one process, many rule sets), not a decomposition problem (many independent capabilities). With microkernel: the core handles the shared workflow, each customer gets a plug-in with their specific rules, adding customer 101 means deploying one new plug-in. With microservices: you'd need to manage 100+ service instances, each with its own deployment pipeline, monitoring, and lifecycle — enormous operational cost for what's fundamentally the same service with different configuration. The exception: if customers need different SLAs (Customer A needs 99.99% availability, Customer B needs 99%), then you need separate deployments (independent scaling and failure domains), which pushes toward a multi-tenant service-based approach. But if they just need different rules with the same operational profile, microkernel is the natural fit.

---
