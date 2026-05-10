# Test — Orchestration-Driven Service-Oriented Architecture (SOA)

> Source: *Fundamentals of Software Architecture*, Ch. 16
> Questions: 9 scenario-based

---

## Q1: You've joined a company that runs its entire order-to-cash process through a TIBCO ESB. The business wants faster feature delivery but every change takes 3 months because it touches the bus. How do you approach modernizing this system?

### Key Points (self-grade checklist)
- [ ] Identifies the ESB as the god-component that all changes flow through
- [ ] Proposes a phased Strangler Fig approach: move logic from the ESB into individual services incrementally
- [ ] Describes the three migration steps: (1) extract logic from ESB into services, (2) replace ESB routing with API gateway, (3) replace orchestration with sagas/Step Functions
- [ ] Acknowledges that ESB logic is often undocumented and written in proprietary languages requiring reverse-engineering
- [ ] Emphasizes that the hardest step is understanding what business rules are buried in transformation maps and routing rules

### Red Flags
- Proposing a big-bang rewrite of the entire ESB at once
- Not acknowledging the proprietary technology challenge (TIBCO BusinessWorks, Oracle BPEL)
- Ignoring the organizational challenge — the ESB team currently owns the critical path

### Reference Answer
I'd use a Strangler Fig approach, migrating one capability at a time out of the ESB. First, I'd reverse-engineer the business rules embedded in the ESB's transformation maps and routing logic — this is typically undocumented and written in proprietary formats. For each capability, I'd extract the logic into a proper service, route traffic through an API gateway instead of the bus, and replace the ESB's orchestration with lightweight workflow tools (Step Functions, Temporal). The key is doing this incrementally — the ESB continues handling unmigrated capabilities while we chip away at it, ensuring the business keeps running throughout.

---

## Q2: A colleague argues that your company's ESB provides valuable centralized governance — service contracts, routing, monitoring, and security all in one place. They want to keep it. How do you respond?

### Key Points (self-grade checklist)
- [ ] Acknowledges the legitimate value of those capabilities (contracts, discovery, monitoring, security)
- [ ] Explains why centralizing them in one component creates a bottleneck (single team owns critical path, every project waits on ESB changes)
- [ ] Maps each SOA capability to its modern incarnation (contracts → OpenAPI/gRPC, discovery → Consul/K8s, routing → API gateway, security → service mesh)
- [ ] Explains the principle: distribute the intelligence to the services rather than centralizing in one bus
- [ ] Notes that the modern alternatives are individually simpler, independently deployable, and don't create a single point of failure

### Red Flags
- Dismissing all ESB capabilities as worthless (they solved real problems)
- Not offering concrete modern alternatives for each capability
- Arguing purely on ideology ("ESBs are bad") without explaining the structural problems

### Reference Answer
Your colleague is right that those capabilities have value — the mistake wasn't the capabilities themselves but centralizing them in one component. Every change touching routing, transformation, or security goes through one team and one codebase, making the ESB the bottleneck for every project. Modern architectures distribute these: service contracts via OpenAPI/gRPC schemas, discovery via Consul or K8s DNS, routing via lightweight API gateways, and cross-cutting concerns via service mesh sidecars. Each is independently deployable and owned by different teams, eliminating the single-team bottleneck while preserving the governance your colleague values.

---

## Q3: You're inheriting a system with a service taxonomy (business services, enterprise services, application services, infrastructure services). Teams are spending weeks getting new services categorized and approved. How do you address this without losing all structure?

### Key Points (self-grade checklist)
- [ ] Identifies the governance overhead as the core problem — classification bottleneck slows delivery
- [ ] Explains why SOA's rigid taxonomy created organizational bottlenecks (every service needed categorization before deployment)
- [ ] Proposes replacing the taxonomy with bounded contexts and team ownership (DDD-aligned)
- [ ] Suggests lightweight governance: service catalog (not taxonomy), API standards, but no approval gates for categorization
- [ ] Retains the useful parts: clear ownership, interface contracts, cross-cutting standards

### Red Flags
- Eliminating all governance ("just let teams do whatever they want")
- Keeping the full taxonomy but trying to "speed it up" — the process itself is the problem
- Not distinguishing between useful standards (API contracts) and bureaucratic overhead (service categorization)

### Reference Answer
The SOA service taxonomy was designed for maximum reuse but creates an approval bottleneck that kills delivery speed. I'd replace the rigid four-layer classification with team-owned bounded contexts — each team owns their services without needing architectural review board approval for categorization. What we keep: API contract standards (OpenAPI specs), a service catalog for discoverability, and shared infrastructure services (auth, logging). What we drop: the requirement that every service be classified as "enterprise," "business," or "application" before it can exist. Structure comes from domain boundaries and team ownership, not governance committees.

---

## Q4: During a post-mortem, you discover that an ESB outage took down 47 services for 2 hours because all inter-service communication routed through it. How do you explain this failure mode to leadership and propose a fix?

### Key Points (self-grade checklist)
- [ ] Explains the ESB as a single point of failure — all communication flows through one component
- [ ] Frames for leadership: the ESB is like a single highway interchange that all traffic must pass through; when it fails, everything stops
- [ ] Proposes moving toward direct service-to-service communication (with service mesh for cross-cutting concerns)
- [ ] Acknowledges this can't be fixed overnight — it requires the phased migration approach
- [ ] Discusses interim mitigations: ESB high-availability clustering, circuit breakers on the client side

### Red Flags
- Only proposing "make the ESB more reliable" without addressing the fundamental architectural flaw
- Not acknowledging this is a systemic problem (not an operations failure)
- Proposing immediate removal of the ESB without a migration plan

### Reference Answer
The ESB is architecturally a single point of failure — all 47 services route every message through it, so its failure is a total system failure by design. I'd explain to leadership that this isn't an operations problem we can fix with more hardware; it's a structural problem where one component is the critical path for everything. Short-term: improve ESB high-availability (active-passive clustering). Medium-term: begin migrating services to direct communication with resilience patterns (circuit breakers, retries) and a service mesh for cross-cutting concerns. The goal is eliminating the single-component dependency so that any one failure has bounded blast radius.

---

## Q5: You're evaluating whether to migrate a legacy SOA system to microservices directly or to an intermediate service-based architecture. What factors drive your decision?

### Key Points (self-grade checklist)
- [ ] Considers team DevOps maturity — microservices require CI/CD, observability, and on-call culture
- [ ] Considers the number of teams and their independence needs
- [ ] Recommends service-based as the default intermediate step (4-12 services, simpler ops)
- [ ] Explains that jumping from ESB-SOA to 50 microservices skips the learning curve
- [ ] Lists criteria for going further to microservices: many independent teams, different scale needs per capability, mature platform team

### Red Flags
- Defaulting to microservices without assessing team maturity
- Not considering service-based as a valid stopping point (it often is!)
- Ignoring the operational gap between running an ESB and running 30+ microservices

### Reference Answer
The key factor is organizational maturity. Migrating from ESB-SOA directly to microservices means going from "one team manages everything" to "every team manages their own infrastructure" — that's a massive operational leap. I'd default to service-based (4-12 coarse-grained services) as the intermediate target, which gives independent deployment and scaling without the full microservices tax. We'd only plan for microservices if we have 10+ independent product teams, significantly different scaling needs per capability, a platform team to provide shared infrastructure, and CI/CD maturity across all teams. Service-based is often the right permanent destination, not just a waypoint.

---

## Q6: The ESB in your legacy system performs message transformation (converting between SOAP, JMS, and REST formats) for all inter-service communication. You need to eliminate the ESB but services speak different protocols. What's your strategy?

### Key Points (self-grade checklist)
- [ ] Identifies protocol bridging as a legitimate capability that needs replacement, not elimination
- [ ] Proposes standardizing on one protocol for new communication (e.g., gRPC or REST/JSON)
- [ ] For legacy services that can't change: use lightweight protocol adapters (sidecar or adapter microservices) per legacy endpoint
- [ ] Distinguishes between the ESB doing transformation centrally (bad) and each service owning its own translation (good)
- [ ] Plans for gradual migration: legacy services get adapters, new services communicate natively

### Red Flags
- Saying "just make all services speak REST" without a migration plan for legacy SOAP/JMS services
- Recreating a centralized transformation layer (that's just rebuilding the ESB)
- Not acknowledging that some legacy services cannot be modified

### Reference Answer
The ESB's protocol bridging solved a real problem — services speaking different protocols need translation. But centralizing it creates the bottleneck we're trying to eliminate. I'd standardize new communication on a single protocol (gRPC for internal service-to-service, REST for external APIs). For legacy services that can't be modified, I'd deploy lightweight adapter sidecars that translate between the legacy protocol and the new standard — each adapter is small, independently deployable, and owned by the team responsible for that legacy service. This distributes the transformation responsibility to the edges rather than concentrating it in one place.

---

## Q7: Your organization has invested $5M in ESB middleware licensing (IBM WebSphere, TIBCO). Management wants to know the ROI of migrating away. How do you build the business case?

### Key Points (self-grade checklist)
- [ ] Quantifies the current total cost: licensing + support contracts + the dedicated ESB team + opportunity cost of slow delivery
- [ ] Calculates delivery velocity cost: if every feature takes 3x longer due to ESB coordination, that's engineering time wasted
- [ ] Includes risk cost: single-point-of-failure outages and their business impact
- [ ] Compares against modern alternatives (open-source service mesh, API gateway) with lower licensing but migration cost
- [ ] Presents as a phased investment with incremental value delivery, not a single large expenditure

### Red Flags
- Only comparing licensing costs (missing the operational and velocity costs)
- Proposing the entire migration cost upfront without showing incremental value
- Not acknowledging the sunk-cost fallacy that management will feel

### Reference Answer
The business case has three components. First, ongoing cost: $5M licensing + $2M/year support + a 6-person ESB team ($1.5M/year) = significant annual spend. Second, velocity tax: if ESB coordination adds 6 weeks to every feature (quantify from actual project data), multiply by engineering cost and feature volume. Third, risk: calculate the cost of 2-3 major outages per year caused by ESB as a single point of failure. Compare this against migration cost (phased over 18 months) and the target state cost (open-source tooling, distributed ownership). Present it as incremental: each migrated capability immediately reduces ESB load and delivers faster from that point forward, so ROI begins accruing before the full migration completes.

---

## Q8: A team proposes building a new "lightweight ESB" using Apache Camel to handle routing between your new microservices. They argue it's different from the old ESB because it's open-source and simpler. How do you respond?

### Key Points (self-grade checklist)
- [ ] Identifies that the architectural problem was centralization of routing logic, not the specific technology
- [ ] Explains that even a "lightweight" central router becomes a coordination bottleneck and single point of failure over time
- [ ] Points out that smart endpoints and dumb pipes is the microservices principle — intelligence belongs in services, not middleware
- [ ] Proposes alternatives: API gateway for edge routing, service mesh for cross-cutting concerns, direct service-to-service for internal communication
- [ ] Acknowledges the team's intent (wanting consistent routing) while redirecting to distributed solutions

### Red Flags
- Accepting the proposal because "it's not technically an ESB"
- Rejecting it purely on naming ("ESB bad") without explaining the structural argument
- Not offering a concrete alternative that addresses the team's actual concern

### Reference Answer
The problem with the original ESB wasn't the technology (IBM vs. open-source) — it was the architectural pattern of centralizing routing intelligence in one component. An Apache Camel "lightweight ESB" will accumulate routing rules over time and eventually become the same coordination bottleneck and single point of failure, just with better syntax. The microservices principle is "smart endpoints, dumb pipes": each service knows how to reach its collaborators, and infrastructure (service mesh, DNS-based discovery) handles the plumbing. If the team wants consistent routing behavior, a service mesh gives that without centralizing logic. If they want edge routing for external consumers, an API gateway serves that specific purpose without becoming a god-component.

---

## Q9: You're planning the migration sequence for a system with 30 services all communicating through an ESB. Some services are critical (payment processing) and some are low-risk (reporting). How do you prioritize what to migrate first?

### Key Points (self-grade checklist)
- [ ] Starts with low-risk, low-dependency services to build migration muscle and prove the pattern
- [ ] Does NOT start with the most critical services (too risky to learn on)
- [ ] Considers dependency graph: migrate leaf services first (few ESB routing rules), then work inward
- [ ] Plans to keep the ESB running for unmigrated services throughout — parallel operation
- [ ] Identifies metrics for success at each stage before proceeding to riskier migrations

### Red Flags
- Starting with the most complex/critical service ("let's do payment first to prove value")
- Proposing a big-bang cutover date
- Not considering the dependency relationships between services through the ESB

### Reference Answer
I'd start with low-risk, leaf services — those with minimal ESB routing rules and low business criticality (e.g., reporting, notifications). This lets us build migration muscle, validate the target architecture, and establish patterns the team can repeat. We work inward on the dependency graph: services with few ESB interactions first, then services with moderate routing complexity, then core services like payment processing last — once the team has proven the patterns 10 times over. The ESB continues running for unmigrated services throughout; we route traffic gradually using feature flags. Each migration has clear success criteria (latency, error rates, deployment frequency) that must be met before we proceed to the next tier.

---
