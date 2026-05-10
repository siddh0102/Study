# Test — Choosing the Right Architectural Style

> Source: *Fundamentals of Software Architecture*, Ch. 18
> Questions: 10 scenario-based

---

## Q1: A startup with 6 engineers asks you to recommend an architecture for their new SaaS product. They have a single team, a modest user base, and want to move fast. Their VC is pressuring them toward microservices. What do you recommend and why?

### Key Points (self-grade checklist)
- [ ] Recommends layered or modular monolith for a single small team
- [ ] Cites Conway's Law — one team naturally produces one deployable; fighting this wastes energy
- [ ] Explains that microservices operational overhead will slow the team down, not speed them up
- [ ] Provides the migration path: start monolithic, extract services when team grows and pain points emerge
- [ ] Addresses the VC concern: modularity is about internal structure, not deployment topology

### Red Flags
- Recommending microservices to satisfy the VC without technical justification
- Not offering a migration path ("you'll be stuck with a monolith forever")
- Ignoring Conway's Law and team size as decision inputs

### Reference Answer
For 6 engineers on one team with a modest scale, I'd recommend a modular monolith. Conway's Law means one team will produce a coupled system regardless of what boxes you draw — the operational overhead of microservices (N pipelines, distributed tracing, service mesh) would consume half their engineering bandwidth. A modular monolith with well-defined internal boundaries gives them the speed of a single deployable while preserving the option to extract services later. I'd tell the VC: "We're building with clean module boundaries so extraction is easy when we grow to multiple teams. Starting distributed with 6 people means we ship slower, not faster."

---

## Q2: You're the architect for a large insurance company with 12 product teams, each owning a different line of business. They currently share a monolithic Java application and deploy once a month with high failure rates. What architectural style fits?

### Key Points (self-grade checklist)
- [ ] Identifies the need for independent deployment across multiple teams
- [ ] Considers service-based (4-12 services) or microservices depending on DevOps maturity
- [ ] Applies Conway's Law: 12 teams need 12 independent deployable units (at minimum)
- [ ] Assesses DevOps maturity as the key discriminator between service-based and microservices
- [ ] Provides the five practical outputs: what style, why, trade-offs, mitigations, migration path

### Red Flags
- Recommending staying monolithic with 12 teams
- Jumping to microservices without assessing operational maturity
- Not connecting the monthly deploy pain to the architecture choice

### Reference Answer
With 12 independent product teams stepping on each other in a shared monolith, the monthly deploy is failing because changes from all teams are deployed simultaneously — any failure blocks everyone. The minimum viable improvement is service-based architecture: each line of business becomes its own deployable service (roughly one per team), giving independent release cycles. Whether to go further to microservices depends on DevOps maturity: do teams have CI/CD pipelines, automated testing, observability, and on-call rotations? If yes, microservices with bounded contexts per team. If not, start service-based and invest in platform capabilities. The trade-off: we accept distributed systems complexity in exchange for independent team velocity and deployment safety.

---

## Q3: Your team is building a data pipeline that ingests raw data from 15 sources, transforms it through 8 steps (validation, enrichment, normalization, aggregation, etc.), and outputs to a data warehouse. What architecture fits?

### Key Points (self-grade checklist)
- [ ] Identifies this as a "workflow transformation" pattern — maps directly to Pipeline architecture
- [ ] Explains why: linear chain of transformations with clear input/output contracts between stages
- [ ] Notes that pipeline scores well on simplicity and cost (low operational overhead)
- [ ] Acknowledges limitations: not suitable if the steps need to scale independently at vastly different rates
- [ ] Mentions that if stages need independent scaling, event-driven with stream processing may be better

### Red Flags
- Recommending microservices for a straightforward ETL pipeline
- Not recognizing the natural fit between sequential transformation and pipeline architecture
- Over-engineering with event-driven when the workflow is linear and batch-oriented

### Reference Answer
This is a textbook pipeline architecture use case. The work is a linear chain of transformations: raw data enters, passes through validation, enrichment, normalization, and aggregation stages, and exits as warehouse-ready output. Each stage has a clear input contract and output contract. Pipeline gives you simplicity, low cost, and easy testability (each filter can be tested in isolation). I'd only deviate if specific stages need radically different scaling (e.g., enrichment calls an external API and needs 100x throughput) — in that case, event-driven with stream processing (Kafka Streams, Flink) lets individual stages scale independently. But for a batch or near-real-time ETL with moderate, uniform load, pipeline is the right fit.

---

## Q4: You're choosing between event-driven and microservices (synchronous) for a system where 5 services need to react when a new customer signs up. Walk me through how you'd decide.

### Key Points (self-grade checklist)
- [ ] Identifies the "multi-consumer reaction" pattern as naturally event-driven
- [ ] Explains that one event with 5 independent consumers is looser coupling than 5 synchronous API calls
- [ ] Discusses async benefits: signup doesn't block on all 5 reactions completing, services can be independently available
- [ ] Notes that most real systems are hybrid: signup API is synchronous for the user, but downstream reactions are event-driven
- [ ] Considers the trade-off: eventual consistency means some reactions may be delayed

### Red Flags
- Treating it as a binary choice (most systems use both patterns)
- Proposing the signup service synchronously call all 5 downstream services (creates coupling and latency)
- Not considering what happens if one of the 5 services is down

### Reference Answer
The "one trigger, many reactions" pattern maps naturally to event-driven. I'd have the signup service publish a "CustomerCreated" event, and each of the 5 services (welcome email, CRM update, analytics, provisioning, compliance check) subscribes independently. This is superior to 5 synchronous calls because: signup latency doesn't grow with each new consumer, any consumer can be down without blocking signup, and adding a 6th consumer requires zero changes to the signup service. The trade-off is eventual consistency — the welcome email might arrive 2 seconds after signup rather than within the same request. For most systems this is acceptable. The user-facing signup itself remains synchronous (create account, return success), but all side effects are event-driven.

---

## Q5: A product manager asks: "We chose event-driven architecture but now our read queries are slow because data is spread across multiple services. Did we choose wrong?" How do you respond?

### Key Points (self-grade checklist)
- [ ] Identifies this as the known trade-off of event-driven: optimized for writes/reactions, not for cross-service reads
- [ ] Proposes CQRS as the mitigation: build read-side materialized views that aggregate data from multiple event streams
- [ ] Explains that the style wasn't wrong — the missing piece is a compensating pattern for read performance
- [ ] Connects to the "what are the trade-offs and mitigations" step of style selection
- [ ] Reassures that this is normal: every architecture style has weaknesses that require compensating patterns

### Red Flags
- Saying "yes, you chose wrong, start over"
- Not knowing CQRS as the standard mitigation for read performance in event-driven systems
- Treating architecture selection as one-and-done with no need for compensating patterns

### Reference Answer
You didn't choose wrong — you're experiencing the known read-performance trade-off of event-driven architecture, and it has a well-established mitigation. When data is distributed across services that communicate via events, cross-service queries can't do simple JOINs. The solution is CQRS (Command Query Responsibility Segregation): build dedicated read-side services that consume events from multiple sources and maintain denormalized materialized views optimized for your specific query patterns. This is exactly what "what do we do about the trade-offs?" means in the style selection process. Every architecture style has weaknesses — the question isn't whether they exist, but whether you've planned mitigations.

---

## Q6: Your system has a stable core rule engine (pricing formulas, underwriting rules) that rarely changes, but different clients need different rule configurations. Customer-specific variants are the primary source of complexity. What architecture fits?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "stable core + variant rules" pattern — maps to Microkernel architecture
- [ ] Explains microkernel: a core system with plug-in modules for variant behavior
- [ ] Notes that microkernel scores well on evolutionary architecture (adding new variants is adding new plug-ins)
- [ ] Considers that the stable core reduces risk while plug-ins allow per-customer customization
- [ ] Mentions this is common in insurance, finance, and SaaS platforms with customer-specific rules

### Red Flags
- Recommending microservices for a rule-variant problem (over-engineering)
- Not recognizing the microkernel pattern's fit for "stable core + variants"
- Proposing to rebuild the entire system for each new customer variant

### Reference Answer
This maps directly to microkernel architecture. The core system contains the stable rule engine (pricing formulas, underwriting logic), and each customer's specific rules are implemented as plug-in modules. Adding a new customer means creating a new plug-in — not modifying the core and not deploying a new service. This scores well on evolutionary architecture (easy to add variants), cost (single deployable with plug-in loading), and simplicity. It's the dominant pattern for insurance platforms, configurable SaaS products, and any system where the "what" is stable but the "how" varies per customer. The trade-off is that the core becomes a deployment bottleneck if it needs to change frequently — but your requirement is that it rarely does.

---

## Q7: You've selected microservices for a new system. The VP of Engineering asks: "What are we giving up by choosing this style?" How do you answer honestly?

### Key Points (self-grade checklist)
- [ ] Performance: every cross-service call adds network latency (2-star rating)
- [ ] Cost: expensive to operate (infrastructure, tooling, multiple pipelines)
- [ ] Simplicity: distributed systems are inherently complex (1-star rating)
- [ ] Testability: integration testing across many services is difficult (3-star rating)
- [ ] Provides concrete mitigations for each sacrifice (caching for performance, platform team for cost, contract testing for testability)

### Red Flags
- Saying "nothing, microservices are strictly better"
- Listing trade-offs without proposing mitigations
- Not connecting trade-offs to concrete engineering costs (time, money, complexity)

### Reference Answer
Honest answer: we're sacrificing performance, simplicity, cost, and testability. Performance drops because every cross-service call adds network latency — an in-process method call takes nanoseconds; a network call takes milliseconds. Simplicity disappears because we now manage distributed tracing, eventual consistency, partial failures, and service discovery. Cost rises because each service needs its own pipeline, monitoring, and infrastructure. Testability suffers because integration testing across 20 services requires complex test environments. Our mitigations: async communication and caching for performance, a platform team to handle infrastructure complexity, contract testing to validate service interactions without full integration environments, and observability investment (OpenTelemetry) to make the distributed system debuggable.

---

## Q8: Your system currently uses a layered monolith. The team is experiencing scaling issues — the search feature needs 50 instances but the rest of the system needs only 2. The monolith forces you to run 50 instances of everything. What's your migration path?

### Key Points (self-grade checklist)
- [ ] Identifies "substantially different scalability per capability" as a key driver for decomposition
- [ ] Proposes extracting search as a separate service while keeping the rest as a monolith or service-based
- [ ] Doesn't recommend full microservices just because one capability needs independent scaling
- [ ] Explains this is a hybrid: monolith for most capabilities, extracted service for the scaling outlier
- [ ] Discusses the migration path: extract the hot path first, evaluate whether further decomposition is needed

### Red Flags
- Recommending breaking the entire system into 30 microservices because of one scaling issue
- Not considering that extracting just the search service might be sufficient
- Ignoring the cost of over-decomposing for a single scaling concern

### Reference Answer
This is the "unequal scaling" driver — the search capability needs radically different scaling from everything else. But this doesn't justify breaking the entire system into microservices. I'd extract search into its own independently-scalable service (potentially backed by Elasticsearch, running 50 instances) while the rest of the system remains a monolith or becomes a service-based system with 2 instances. This gives us the scaling benefit where it matters without paying the distributed systems tax everywhere. Migration path: extract search behind an internal API, deploy it independently, scale it to 50, validate everything works. Then evaluate: are there other capabilities with similarly divergent scaling needs? If not, we're done. Not every system needs to become microservices.

---

## Q9: Two stakeholders disagree on architecture. The security team insists on a monolithic approach for easier audit compliance. The product team wants microservices for faster feature delivery. How do you navigate this?

### Key Points (self-grade checklist)
- [ ] Identifies this as a strategic constraint conflict that requires explicit trade-off analysis
- [ ] Proposes a hybrid: microservices for most capabilities but with centralized audit infrastructure (service mesh for mTLS, centralized logging)
- [ ] Validates the security team's concern: distributed systems do make audit harder (more endpoints, more data flows to track)
- [ ] Validates the product team's concern: monolithic deployment blocks independent feature delivery
- [ ] Suggests specific mitigations: service mesh for security policy enforcement, centralized audit log service, compliance-as-code

### Red Flags
- Dismissing either stakeholder's concern as invalid
- Not proposing a concrete compromise architecture
- Choosing one side without demonstrating understanding of both concerns

### Reference Answer
Both concerns are legitimate — the architecture must serve both. I'd propose microservices for feature velocity, but with security constraints addressed architecturally: a service mesh (Istio/Linkerd) enforcing mTLS and access policies uniformly across all services, a centralized audit log service that all services write to (common ownership pattern), and compliance-as-code that automatically validates security requirements in CI/CD. This gives product teams independent deployment while giving security a single pane of glass for audit trails and policy enforcement. The key insight for both parties: security and agility aren't mutually exclusive — they require intentional architectural investment rather than choosing one over the other.

---

## Q10: You've been asked to choose an architecture for a new system but the requirements are ambiguous and the domain is not well understood. The team wants a definitive architecture decision now. What do you do?

### Key Points (self-grade checklist)
- [ ] Resists premature architecture decisions when the domain is unclear
- [ ] Proposes starting with the simplest viable style (modular monolith or service-based) that preserves optionality
- [ ] Emphasizes evolutionary architecture: the ability to change later is more important than getting it "right" now
- [ ] Recommends investing in understanding the domain first (event storming, DDD exploration) before committing to a distributed style
- [ ] Cites the "migration path" question: every style decision should include "what if we outgrow this?"

### Red Flags
- Making a definitive distributed architecture decision with ambiguous requirements
- Choosing microservices "just in case" when the domain isn't understood
- Not pushing back on the team's desire for certainty when certainty isn't available

### Reference Answer
I'd resist making a definitive distributed architecture decision with an unclear domain — that's how you get service boundaries that don't match reality, which means a distributed monolith. Instead, I'd start with a modular monolith: invest in understanding the domain (event storming workshops, DDD bounded context exploration) while building with clean internal module boundaries. This preserves maximum optionality — once we understand the domain, extraction to services is straightforward because the boundaries are already clean. The architecture decision I'd make now is: "We will use a modular monolith with enforced module boundaries, and revisit the distributed architecture decision in 3 months when we understand our domain better." That's a legitimate ADR.

---
