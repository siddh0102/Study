# Test — Coupling & Architectural Decomposition (Hard Parts)

> Source: *Software Architecture: The Hard Parts*, Ch. 1-3
> Questions: 10 scenario-based

---

## Q1: A team member says "we should use microservices because that's the industry best practice." How do you respond, drawing on the Hard Parts philosophy?

### Key Points (self-grade checklist)
- [ ] Directly challenges the premise: "there are no best practices in architecture"
- [ ] Explains that patterns are trade-off shapes, not recipes — context determines fit
- [ ] Asks what problem microservices would solve: what are we optimizing for? what do we sacrifice?
- [ ] Proposes the structured approach: identify dimensions, map trade-offs, pick and write ADR
- [ ] Notes that the same pattern that saves one team can sink another under different constraints

### Red Flags
- Agreeing because microservices are "modern" or "industry standard"
- Dismissing microservices entirely without evaluating the context
- Not demanding a specific problem statement before choosing a solution

### Reference Answer
I'd push back on the premise: the Hard Parts book opens with "there are no best practices in architecture." Patterns aren't recipes — they're trade-off shapes. Microservices optimizes for independent deployment, team autonomy, and fault isolation, but sacrifices simplicity, performance, and operational cost. The question isn't "are microservices best practice?" but "what problem are we solving, what are we willing to give up, and is this the best trade-off for our specific constraints?" I'd walk the team through the structured decision process: identify the forces driving change (scalability? deployability? team independence?), map the trade-offs of each option, then pick consciously and write an ADR documenting the choice and what we sacrificed.

---

## Q2: You're analyzing coupling between services and discover that Service A has low static coupling to Service B (no shared libraries, no imported SDKs) but at runtime, Service A makes synchronous HTTP calls to Service B and blocks until it responds. Is this system well-decoupled?

### Key Points (self-grade checklist)
- [ ] Distinguishes between static coupling (compile-time/design-time) and dynamic coupling (runtime interaction)
- [ ] Identifies that low static coupling with high dynamic coupling is a common but problematic pattern
- [ ] Explains that the synchronous HTTP call creates tight runtime coupling — B's availability and latency directly affect A
- [ ] Notes that dynamic coupling is invisible in code analysis — you only see it when the system runs
- [ ] Proposes measuring both dimensions: static analysis for afferent/efferent, runtime observation for call patterns

### Red Flags
- Saying "low static coupling means well-decoupled" without considering dynamic coupling
- Not recognizing that coupling has two independent dimensions
- Ignoring the runtime dependency that makes A fail when B fails

### Reference Answer
No — this system has low static coupling but high dynamic coupling, and both dimensions matter. Static coupling (what's wired at compile time) looks clean: no shared SDKs or libraries. But dynamic coupling (runtime interaction) is tight: A synchronously calls B and blocks, meaning A's availability, latency, and failure modes are directly dependent on B. If B goes down, A goes down. The system is only truly decoupled if both dimensions are addressed. To reduce dynamic coupling: consider making the call async (publish an event, don't block), add circuit breakers (fail fast instead of blocking), or cache B's responses (reduce runtime dependency). A system can look perfectly decoupled in code review but be tightly coupled in production.

---

## Q3: You're decomposing a monolith and need to decide between synchronous orchestration and asynchronous choreography for a workflow that spans three services. Walk me through your decision framework.

### Key Points (self-grade checklist)
- [ ] Identifies the three dynamic coupling axes: Communication (sync/async), Consistency (atomic/eventual), Coordination (orchestrated/choreographed)
- [ ] Explains orchestration: central controller manages the workflow (simpler to understand, single point of failure)
- [ ] Explains choreography: services react to events with no central controller (more resilient, harder to trace)
- [ ] Provides selection criteria: error handling complexity favors orchestration; resilience favors choreography
- [ ] Notes that not all 8 combinations of the three axes are coherent — some are anti-patterns

### Red Flags
- Choosing based on personal preference rather than explicit trade-offs
- Not considering all three axes together (communication, consistency, coordination)
- Not mentioning that the choice depends on error handling and observability requirements

### Reference Answer
I'd evaluate along three axes. Communication: does the caller need an immediate response, or can it fire-and-forget? If the user is waiting for a result, sync is likely needed at the edge. Consistency: must all three steps succeed or fail atomically, or can the system converge eventually? Atomic requires tight coordination; eventual allows independence. Coordination: orchestration gives a single place to see the full workflow and handle errors — choreography distributes responsibility and eliminates the single coordinator. My heuristic: if error handling is complex (many compensation paths) and observability matters, orchestration with something like Step Functions or Temporal. If resilience and independent scalability matter more, choreography with events. The workflow's error complexity usually tips the decision — complex compensation logic is much harder to implement in a choreographed system.

---

## Q4: Your organization wants to decompose their monolith. The VP asks "why should we spend 6 months re-architecting when things work?" What business case do you present?

### Key Points (self-grade checklist)
- [ ] Translates architectural drivers into business language: maintainability → developer productivity, testability → quality/speed, deployability → time-to-market
- [ ] Uses specific, measurable pain points: "deploys take 4 hours," "a bug in reporting crashed ordering for 2 hours"
- [ ] Connects to the six forces driving re-modularization: maintainability, testability, deployability, scalability, availability, fault tolerance
- [ ] Frames it as risk reduction and velocity improvement, not technical purity
- [ ] Notes that "we want microservices" is not a business case — specific pain points are

### Red Flags
- Saying "microservices are modern" or using technical arguments without business translation
- Not quantifying the current pain in terms the VP understands (hours, dollars, risk)
- Presenting it as all-or-nothing rather than incremental

### Reference Answer
I'd present concrete, quantifiable pain. "Our deploys take 4 hours and require a full-team coordination meeting — that's 48 engineer-hours per deploy, 24 deploys per year = 1,152 wasted hours annually. Last quarter, a bug in the reporting module crashed the order pipeline for 2 hours, costing $400K in lost revenue — because they share a process. Our testing suite takes 90 minutes, so engineers batch changes and ship weekly instead of daily." These map to architecture drivers: fault tolerance (one bug shouldn't crash everything), deployability (teams should ship independently), maintainability (changes should be scoped). The investment isn't about technical purity — it's about reducing concrete, measurable business risk and accelerating delivery velocity.

---

## Q5: You discover that Service X in your system has high afferent coupling (15 other services depend on it) and is also a critical path for all user requests. What are the implications and what do you do about it?

### Key Points (self-grade checklist)
- [ ] Explains afferent coupling: "how many things depend on me" — Service X is a highly-depended-upon shared component
- [ ] Identifies the risk: Service X is a single point of failure for 15 services; any downtime cascades everywhere
- [ ] Notes it will become a performance bottleneck under load (15x traffic concentration)
- [ ] Proposes mitigations: make Service X extremely reliable (redundancy, caching), consider splitting its responsibilities, evaluate whether some consumers could cache or replicate its data
- [ ] Discusses the organizational implication: the team owning Service X needs commensurate investment (staffing, on-call)

### Red Flags
- Ignoring the problem because "it works right now"
- Only suggesting "make it more reliable" without considering reducing dependencies
- Not recognizing that high afferent coupling creates an organizational bottleneck too

### Reference Answer
High afferent coupling means Service X is the foundation 15 other services stand on — if it falls, everything falls. This creates three problems: reliability risk (it's a system-wide SPOF), performance bottleneck (it receives 15x concentrated traffic), and organizational bottleneck (its team becomes the critical path for everyone else's features). Mitigations, in priority order: First, make it bulletproof — multi-AZ deployment, aggressive caching, circuit breakers on all callers. Second, evaluate which consumers could reduce their dependency — can some cache Service X's data locally via replicated caching instead of calling it per-request? Third, if it's doing too many things (high afferent often signals a "god service"), consider splitting its responsibilities so the blast radius of any one failure is smaller.

---

## Q6: You're evaluating whether to split a monolith using component-based decomposition or tactical forking. The monolith's code is highly entangled — classes cross-reference each other unpredictably and static analysis shows a "big ball of mud." Which approach do you recommend?

### Key Points (self-grade checklist)
- [ ] Identifies that highly entangled code with unclear boundaries suggests tactical forking
- [ ] Explains tactical forking: clone the full codebase, delete what's not needed in each fork until each becomes one service
- [ ] Notes that component-based requires at least some logical structure to identify components — this codebase lacks it
- [ ] Acknowledges tactical forking's downsides: significant duplication during transition, each fork starts as a full monolith
- [ ] Considers the third option: re-modularize first as a monolith, THEN use component-based decomposition

### Red Flags
- Recommending component-based without acknowledging the precondition (code must have some structure)
- Not knowing tactical forking exists as an option for highly entangled code
- Not mentioning the "re-modularize first" option

### Reference Answer
For a highly entangled codebase where static analysis shows a big ball of mud, component-based decomposition has a precondition problem — you can't identify components when everything cross-references everything. Two options: tactical forking or re-modularize first. Tactical forking: clone the entire codebase per target service and delete everything not needed until each fork implements one capability. This works because each fork starts as a running system (full copy), and you pare down iteratively while validating nothing breaks. The downside: massive duplication during transition. The alternative: invest in re-modularizing the monolith first (break cycles, enforce package boundaries, extract interfaces) to create the structure component-based decomposition needs. I'd lean toward re-modularize first because it de-risks the eventual extraction and teaches the team about domain boundaries before they go distributed.

---

## Q7: A colleague says "we need to split our system for scalability." Using the Hard Parts framework, what questions do you ask before agreeing?

### Key Points (self-grade checklist)
- [ ] Asks which SPECIFIC capability needs different scaling (not the whole system)
- [ ] Applies the disintegrator analysis: is scalability the actual driver, or are there other concerns (deployability, fault tolerance)?
- [ ] Checks for integrator forces: would splitting create distributed transaction problems, chatty communication, or data relationship issues?
- [ ] Proposes the trade-off worksheet: compare Option A (split) vs Option B (keep together) across all dimensions
- [ ] Ensures the decision will be documented in an ADR with named drivers, not "feels right"

### Red Flags
- Agreeing immediately without investigating integrator forces
- Not asking which specific part needs different scaling
- Not questioning whether splitting actually solves the scalability concern

### Reference Answer
Before agreeing, I'd ask: "Which specific capability needs different scaling?" If search needs 50x scale but everything else needs 2x, we split search — not everything. Then I'd check integrator forces: "What database transactions span the parts you want to split? How often do they need each other's data? Would splitting create chatty cross-service communication?" I'd fill in the trade-off worksheet: splitting gains independent scaling but costs us ACID transactions, adds network latency, increases operational complexity. If the capability satisfies 2+ disintegrators (scalability + different change rate, perhaps) and 0-1 integrators, splitting is justified. If it satisfies 2+ integrators (shared transactions + frequent joins), keep it together and find another way to scale (maybe read replicas, caching, or separating read/write paths within the monolith).

---

## Q8: You've split your monolith into 5 services. Teams report that completing one user action (placing an order) now requires 8 synchronous service-to-service calls. What went wrong?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "chatty communication" integrator force — a signal that services are too fine-grained
- [ ] Explains that lots of cross-service hops = brittle and slow; any single failure breaks the chain
- [ ] Applies the granularity integrator: "workflow & choreography" pulling toward consolidation
- [ ] Proposes evaluation: which of those 8 calls are between services that should be one service?
- [ ] Notes that 8 sync calls for one user action is a distributed monolith symptom — same coupling, more network calls

### Red Flags
- Suggesting "just make the calls async" without questioning the boundaries
- Not recognizing this as a granularity problem
- Accepting 8 sync hops as normal for microservices

### Reference Answer
Eight synchronous calls for one user action is a strong signal that service boundaries are drawn incorrectly — you've likely over-decomposed. The "workflow & choreography" integrator force says: lots of cross-service hops means chatty and brittle. Each hop adds latency and a failure point; the probability of the full chain succeeding is the product of individual reliabilities (0.99^8 = 0.92 — 8% failure rate even with 99% reliable services). I'd map the 8 calls and ask: which services are always called together for this workflow? Those are likely one bounded context that was incorrectly split. Merge them back. For the remaining calls that genuinely cross domain boundaries, evaluate whether they should be async (the caller doesn't need an immediate result) or whether data can be denormalized to eliminate the call entirely.

---

## Q9: Your team is about to make a decision about inter-service communication (sync REST vs. async events). How do you structure this as a trade-off analysis using the Hard Parts methodology?

### Key Points (self-grade checklist)
- [ ] Uses the three-step process: identify dimensions, map trade-offs, pick + write ADR
- [ ] Fills in the trade-off worksheet across all dimensions (performance, scalability, availability, fault tolerance, operational complexity, developer experience, data consistency)
- [ ] Identifies that sync REST wins on simplicity and immediate consistency but loses on availability and fault tolerance
- [ ] Identifies that async events wins on decoupling and fault tolerance but adds eventual consistency complexity
- [ ] Commits to writing an ADR with the chosen option, rejected option, and explicit "why"

### Red Flags
- Choosing based on personal preference without structured analysis
- Only listing benefits of the chosen option without acknowledging what was sacrificed
- Not documenting the decision in an ADR

### Reference Answer
Following the Hard Parts methodology: Step 1 — identify dimensions. I'd create a table with rows for performance, scalability, availability, fault tolerance, operational complexity, developer experience, and data consistency. Step 2 — map trade-offs for each option. Sync REST: immediate consistency, simple mental model, easy debugging, but tight availability coupling (caller fails if callee is down), latency chains, and no buffering during traffic spikes. Async events: temporal decoupling (caller doesn't wait), natural buffering (queue absorbs spikes), fault tolerance (downstream outage doesn't break upstream), but eventual consistency, harder debugging, and additional infrastructure (message broker). Step 3 — pick based on which dimensions matter most for our specific use case, then write an ADR documenting what we chose, what we rejected, and why — naming the specific trade-offs we accepted.

---

## Q10: You're consulting for a company that wants to break apart their monolith but can't articulate WHY they want to decompose. They just feel it's "too big." How do you help them identify whether decomposition is actually warranted?

### Key Points (self-grade checklist)
- [ ] Uses the six forces driving re-modularization: maintainability, testability, deployability, scalability, availability, fault tolerance
- [ ] Asks probing questions to surface specific pain: "How long do deploys take? How often do unrelated changes break each other? How long does the test suite run?"
- [ ] Explains that "too big" isn't a business case — specific, measurable pain points are
- [ ] Notes that if they can't identify specific drivers, decomposition may not be justified
- [ ] Frames the output as: if you find 2+ legitimate drivers with measurable impact, decompose; if not, improve the monolith internally

### Red Flags
- Agreeing to decompose without identifying specific drivers
- Dismissing their intuition entirely ("big is fine, don't worry about it")
- Not connecting architectural pain to measurable business outcomes

### Reference Answer
"Too big" is a feeling, not a driver. I'd help them surface specifics using the six re-modularization forces. Questions: "How long does a deploy take? (Deployability.) How long does the test suite take? (Testability.) When one feature breaks, does it take down unrelated features? (Fault tolerance.) Do different parts need to scale differently? (Scalability.) How many teams are stepping on each other? (Maintainability.)" For each pain point they identify, I'd quantify the business impact: deploy takes 4 hours and fails 30% of the time? That's measurable. If they can identify 2+ forces with concrete, measured impact, decomposition is warranted. If they can't find specific pain — if it "feels big" but deploys are fast, tests are quick, and teams aren't blocked — then the answer might be: improve internal modularity (better packages, enforce boundaries) without going distributed.

---
