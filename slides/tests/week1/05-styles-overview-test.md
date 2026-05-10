# Test — Architectural Styles: Overview & Foundations

> Source: *Fundamentals of Software Architecture*, Ch. 9
> Questions: 9 scenario-based

---

## Q1: A startup CTO says "We're going with microservices from day one because we want to scale." Walk them through why this might be premature, using the style selection decision tree and the eight fallacies.

### Key Points (self-grade checklist)
- [ ] The decision tree starts with domain partition vs. technical — not with "microservices"
- [ ] Microservices incur all eight fallacies of distributed computing from day one (network unreliability, latency, etc.)
- [ ] A startup likely doesn't know its domain boundaries well enough yet to decompose correctly
- [ ] Alternative path: modular monolith gives domain partitioning without distributed complexity
- [ ] "Scale" should be quantified — most startups don't need microservices-level scale initially

### Red Flags
- Agreeing that microservices is the right default for new projects
- Not mentioning the eight fallacies and their operational cost
- Not offering a concrete alternative path (modular monolith, service-based)

### Reference Answer
I'd push back: "What scale problem are you solving today?" Most startups struggle to get 100 users, not 100 million. Microservices on day one means paying the tax of all eight fallacies immediately — network failures, latency, security boundaries, operational complexity — while your domain boundaries are still undefined. You'll decompose wrong and pay to recompose later. Instead, start with a modular monolith: domain-partitioned code in a single deployment. You get clean boundaries, easy extraction later, and zero distributed-systems tax. When you hit a specific scaling wall (one component needs 10x capacity while others don't), extract that component. Microservices is an optimization, not a starting point.

---

## Q2: You're comparing architectural styles for a mid-sized insurance application. The business needs good performance, high reliability, moderate scalability, and the team has limited distributed-systems experience. Using the style ratings, which style(s) would you evaluate, and which would you eliminate immediately?

### Key Points (self-grade checklist)
- [ ] Eliminate styles that score 1-star on requirements: pure layered (1-star scalability), space-based (overkill complexity)
- [ ] Service-based architecture fits: 4-star performance, 4-star reliability, 3-star scalability, moderate complexity
- [ ] Event-driven gives 5-star performance/scalability but 2-star simplicity — bad fit for limited distributed experience
- [ ] Team skill is a real constraint that star ratings don't capture — a theoretically perfect style the team can't operate is useless
- [ ] Reference the decision tree: domain partition → not single deployable → mostly sync → no extreme elasticity → coarse granularity → service-based

### Red Flags
- Choosing based on star ratings alone without considering team capability
- Recommending event-driven or microservices to a team with limited distributed-systems experience
- Not using the decision tree as a structured approach

### Reference Answer
Walking through the decision tree: insurance is domain-partitioned, needs multiple deployables (different characteristics per domain), communication is mostly synchronous (claims processing is request/response), no extreme elasticity needed, and granularity should be coarse given team experience. That points to service-based architecture. Star ratings confirm: 4-star on performance, 4-star on reliability, 3-star on scalability — all meeting or exceeding needs. I'd eliminate event-driven (team lacks async debugging skills), microservices (operational complexity exceeds team maturity), and pure layered (can't meet scalability needs). Service-based is the pragmatic fit — enough distribution for scalability without overwhelming the team.

---

## Q3: An architect on your team says "We chose event-driven architecture, so all communication must be asynchronous." Challenge this absolutist thinking using what you know about style combinations.

### Key Points (self-grade checklist)
- [ ] Real systems often combine styles — choosing a primary style doesn't mandate purity
- [ ] Some operations legitimately need synchronous response (user clicks "Buy" and needs confirmation)
- [ ] Event-driven internally doesn't preclude synchronous edges (API gateway → synchronous response, backed by async internal processing)
- [ ] The decision tree shows styles as starting points to "tune via patterns & decisions"
- [ ] Reference: a service-based architecture where one service uses event-driven internally is explicitly mentioned as valid

### Red Flags
- Agreeing that style choice must be absolute and pure
- Not recognizing that hybrid approaches are common and valid
- Unable to articulate when synchronous is appropriate within an event-driven system

### Reference Answer
Style choice is a default shape, not a religious commitment. Saying "we're event-driven" means our primary coordination mechanism is events — it doesn't mean every interaction must be async. User-facing API endpoints often need synchronous response (the user expects immediate confirmation). The pattern is: synchronous at the edge (request/reply to the client), event-driven internally (OrderPlaced event triggers inventory, email, analytics independently). Many real systems are "service-based with event-driven internals" or "microservices with synchronous API gateway." Purity for purity's sake leads to worse user experience and unnecessary complexity in simple operations.

---

## Q4: Your organization is considering moving from a monolithic application to a distributed architecture. A senior manager asks "What will be harder that we should prepare for?" Frame your answer around the eight fallacies.

### Key Points (self-grade checklist)
- [ ] Network unreliability: calls between services can fail — need retry, circuit breaker, fallback strategies
- [ ] Latency: what was a nanosecond function call becomes a millisecond network call — 1000x slower minimum
- [ ] Security: every inter-service call crosses a trust boundary — need authentication/authorization between services
- [ ] Operational complexity: monitoring, debugging, tracing across services requires new tooling and skills
- [ ] Bandwidth and transport cost: data serialization, network usage, and infrastructure costs add up

### Red Flags
- Saying "it will be fine with the right tools" without acknowledging fundamental difficulty
- Not being able to name specific fallacies and their practical implications
- Underestimating the cultural/skill shift required (not just a technology change)

### Reference Answer
I'd frame around the eight fallacies they'll violate: (1) Network isn't reliable — every call between services can fail, so you need retries, circuit breakers, and graceful degradation. (2) Latency isn't zero — what was a nanosecond in-process call is now milliseconds over the network, and those add up across call chains. (3) Network isn't secure — every inter-service hop needs authentication, creating a service mesh requirement. (4) Topology changes — services move, scale, and die; you need service discovery. (5) Transport cost isn't zero — serialization, bandwidth, and infrastructure cost real money. Prepare by investing in: distributed tracing, service mesh, circuit breakers, and team training on async patterns. This isn't a technology change — it's a paradigm shift.

---

## Q5: A team has a layered monolith with 5-star simplicity and cost ratings but 1-star deployability and scalability. Business growth means they'll need better deployability within a year. What's the lowest-risk path forward?

### Key Points (self-grade checklist)
- [ ] Don't jump from layered to microservices — that's skipping multiple steps of complexity
- [ ] First option: modular monolith — domain-partition the code within the same deployment, preserving simplicity
- [ ] Second option: service-based — extract 4-6 coarse-grained domain services while keeping shared DB for transactional safety
- [ ] The modular monolith is the intermediate step that improves deployability (independent modules can be released separately with feature flags) while preserving the cost/simplicity strengths
- [ ] Reference the style ratings: service-based gives 3-star deployability (significant improvement) without going to 2-star simplicity (event-driven)

### Red Flags
- Jumping straight to microservices without considering intermediate steps
- Not offering a phased approach
- Ignoring that style ratings show service-based as a natural step up from layered

### Reference Answer
The lowest-risk path is two phases: First, re-partition the monolith by domain instead of technical layer — become a modular monolith. This gives you clean domain boundaries (preparing for future extraction) and enables independent module deployment via feature flags, all without distributed-systems complexity. Second, if the monolith's single-deployment constraint is still blocking you, extract the most deployment-bottlenecked domains as coarse-grained services (service-based architecture). This gives 3-star deployability with moderate complexity. Each phase is reversible and builds on the previous one. Jumping directly to microservices from a layered monolith is a triple-jump that overwhelms most teams.

---

## Q6: You need to choose between monolithic and distributed for a system that has strong ACID transaction requirements across multiple business domains. How does this constraint influence your style selection?

### Key Points (self-grade checklist)
- [ ] ACID across domains is trivial in a monolith (single DB transaction) but hard in distributed (sagas, compensation, eventual consistency)
- [ ] This constraint pushes toward monolithic styles (layered, modular monolith) or service-based with shared DB
- [ ] If you go distributed with per-service databases, you pay for saga complexity and lose strong consistency
- [ ] The trade-off: monolithic simplifies transactions but limits independent scalability and deployability
- [ ] Service-based with shared DB is the pragmatic middle: some service independence while preserving ACID

### Red Flags
- Recommending microservices without acknowledging the ACID transaction challenge
- Not knowing that distributed transactions require sagas/compensation
- Treating ACID as a nice-to-have rather than a hard constraint that drives architectural choice

### Reference Answer
Strong ACID across domains is the strongest argument for staying monolithic or choosing service-based with a shared database. In a monolith, cross-domain transactions are just database transactions — simple, proven, atomic. In microservices with per-service DBs, you need sagas (sequences of local transactions with compensating actions on failure), which are complex to implement, hard to debug, and provide only eventual consistency. My recommendation: if ACID is truly non-negotiable across these domains, use service-based architecture with a shared database. You get independent deployment and domain isolation while preserving transactional integrity. Only go to per-service databases if you can prove the domains genuinely tolerate eventual consistency.

---

## Q7: An architect presents a decision: "We're using technical partitioning because our team is organized by technical specialty (frontend team, backend team, DBA team)." Is this a valid justification? What concerns would you raise?

### Key Points (self-grade checklist)
- [ ] Conway's Law validates the alignment — architecture matching org structure reduces friction
- [ ] But: Conway's Law is also a warning — this org structure may be the problem, not a given constraint
- [ ] Technical partitioning means every new feature requires coordination across all three teams (frontend + backend + DB)
- [ ] This creates delivery bottlenecks: a simple feature needs three teams' backlogs to align
- [ ] Consider the "inverse Conway maneuver" — restructure teams by domain to enable domain-partitioned architecture

### Red Flags
- Accepting the justification uncritically because Conway's Law matches
- Not recognizing that the org structure might need to change
- Failing to articulate the delivery coordination problems technical partitioning creates

### Reference Answer
Conway's Law means the architecture will naturally mirror the org structure — but that's an observation, not a recommendation. The concern: with technical team silos, every business feature (e.g., "add discount codes to checkout") requires coordination across frontend, backend, and DBA teams. Three backlogs must align, three teams must communicate, and delivery slows to the speed of the slowest team. If the business needs frequent feature delivery, I'd advocate for the inverse Conway maneuver: reorganize into cross-functional domain teams (each with frontend, backend, and DB skills) and then the architecture can naturally shift to domain partitioning. The org structure should serve the architecture strategy, not constrain it.

---

## Q8: You've used the style decision tree and landed on "Event-Driven." But your team has never operated an event-driven system. What factors beyond the decision tree should influence your final decision?

### Key Points (self-grade checklist)
- [ ] Team skill and operational maturity are real constraints not captured in star ratings
- [ ] A style the team can't operate is worse than a theoretically suboptimal style they can run well
- [ ] Consider: time investment for training, tooling maturity, hiring difficulty, debugging capability
- [ ] Options: adopt EDA with reduced scope (one service internally), hire experienced staff, choose service-based as interim
- [ ] The decision tree gets you to a starting point — validate against practical constraints before committing

### Red Flags
- Treating the decision tree output as final without considering human/organizational factors
- Saying "we'll just learn on the job" without acknowledging the risk
- Not proposing a graduated adoption path

### Reference Answer
The decision tree identifies the architecturally optimal style — but optimal assumes the team can execute. For a team with no EDA experience, I'd ask: Can we afford the learning curve during delivery? Do we have budget to hire experienced staff? Can we invest in observability tooling (distributed tracing, DLQ monitoring, lag alerts) before we go live? If the answers are "no," I'd recommend service-based architecture as a stepping stone — it's achievable today while we build EDA capability. Or adopt EDA in a limited scope first: one service uses events internally while the overall system remains synchronous. Build confidence incrementally rather than betting the project on a paradigm shift the team can't yet deliver.

---

## Q9: A vendor is pitching "our platform is style-agnostic — it works with any architecture." Using what you know about how styles set defaults, explain why this claim should be examined critically.

### Key Points (self-grade checklist)
- [ ] Style choice sets fundamental defaults for communication patterns, data management, deployment model, and failure modes
- [ ] A platform that's truly "agnostic" likely excels at nothing — it can't optimize for the specific patterns of any style
- [ ] Ask: does it handle async event processing? Synchronous request/reply? Saga coordination? In-process plug-in loading?
- [ ] Different styles need different infrastructure: EDA needs message brokers, microservices need service mesh, microkernel needs plug-in registry
- [ ] "Works with any architecture" often means "provides generic hosting" without style-specific optimization

### Red Flags
- Accepting the vendor's claim without examining what "works with" actually means
- Not understanding that different styles need fundamentally different infrastructure support
- Being unable to articulate what specific infrastructure each style requires

### Reference Answer
I'd probe what "works with any architecture" means operationally. Event-driven needs message brokers with ordering guarantees, dead-letter queues, consumer group management. Microservices needs service discovery, circuit breakers, distributed tracing. Microkernel needs plug-in lifecycle management and registry services. Service-based needs API gateway and shared transaction support. A platform claiming to support all of these either provides only generic compute (and you build everything yourself), or it optimizes for one pattern and awkwardly supports the rest. I'd ask: "Show me how your platform handles saga compensation for failed distributed transactions, AND event replay from a topic, AND in-process plug-in hot-loading." If they can't demonstrate all three well, they support one style and tolerate others.

---
