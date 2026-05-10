# Test — DDD: Bounded Contexts & Strategic Design

> Source: *Domain-Driven Design Distilled* — Vaughn Vernon, Ch. 1-2
> Questions: 10 scenario-based

---

## Q1: Your team has built a single "Customer" entity that is shared across Billing, Shipping, Identity, and Support services. It has 47 fields. Any change requires coordinating 4 teams. How do you explain the problem and propose a fix using DDD concepts?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "God Object" anti-pattern resulting from ignoring bounded context boundaries
- [ ] Explains that "Customer" means different things in each context (payment methods vs. delivery address vs. credentials vs. ticket history)
- [ ] Proposes splitting into separate Customer models per bounded context, each with only the fields that context needs
- [ ] References Ubiquitous Language — each context should have its own precise vocabulary
- [ ] Notes that the 4-team coordination overhead is the direct cost of violating context boundaries

### Red Flags
- Suggesting a "slimmer" shared Customer model rather than separate models
- Not recognizing that the same word has different meanings in different contexts
- Treating this purely as a code organization problem rather than a modeling boundary problem

### Reference Answer
This is the classic God Object that emerges when you ignore bounded contexts. "Customer" means fundamentally different things in each context: Billing cares about payment methods and credit terms, Shipping about delivery addresses and carriers, Identity about credentials and MFA, Support about ticket history and SLA tier. The fix is separate Customer models per bounded context — each with exactly the fields and behavior that context needs. The Billing Customer has payment methods; the Shipping Customer has addresses. They share a common customer ID for correlation but are otherwise independent models with independent evolution. This eliminates the 4-team coordination entirely — each team owns its own Customer definition.

---

## Q2: A new architect on your team asks: "Why not just use namespaces or packages to organize our code? Why do we need this 'bounded context' concept from DDD?" How do you explain the difference?

### Key Points (self-grade checklist)
- [ ] Explains that a namespace is a technical organization tool; a bounded context is a semantic/linguistic boundary
- [ ] A bounded context means every term has exactly one unambiguous meaning within it
- [ ] Bounded contexts drive team ownership, deployment boundaries, and database ownership decisions
- [ ] Namespaces do not prevent semantic confusion — you can have conflicting definitions in the same namespace
- [ ] The key test: if two packages define "Account" differently, they are (or should be) in different bounded contexts

### Red Flags
- Agreeing that namespaces are sufficient
- Describing bounded contexts as purely a code organization technique
- Not connecting bounded contexts to team ownership and language

### Reference Answer
Namespaces organize code; bounded contexts organize meaning. A namespace prevents naming collisions at the compiler level. A bounded context ensures that every term in the model has exactly one unambiguous meaning — enforced by team conversations, not by the compiler. This distinction matters because bounded contexts drive larger decisions: team ownership (one team per context), deployment boundaries (one service per context), and database ownership (one schema per context). Two packages in the same namespace can silently have conflicting definitions of "Account" — no tooling will catch this. Two bounded contexts make this explicit by design, forcing you to define translation at the boundary.

---

## Q3: Your microservice architecture has an "Order Service" that handles order creation, pricing logic, fulfillment routing, and customer notifications. Teams struggle with confused ownership and frequent merge conflicts. What is your diagnosis?

### Key Points (self-grade checklist)
- [ ] Diagnoses that the service spans multiple bounded contexts (Order Management, Pricing, Fulfillment, Notifications)
- [ ] Explains that a microservice should align 1:1 with a bounded context
- [ ] Notes that mixed concerns create confused language (Ubiquitous Language breaks down when a service serves multiple purposes)
- [ ] Recommends decomposing along bounded context lines using domain analysis
- [ ] Warns that this is effectively a distributed monolith within a single service boundary

### Red Flags
- Suggesting the fix is just better code organization within the same service
- Not identifying the multi-context nature of the service
- Recommending splitting by technical layer rather than by business capability

### Reference Answer
This service spans at least four bounded contexts: Order Management, Pricing, Fulfillment, and Notifications. Each has its own language, its own rules, and should have its own team. When one service serves multiple contexts, you get confused ownership (who decides how "Order" behaves — the pricing team or the fulfillment team?), merge conflicts (everyone touches the same codebase), and no clear Ubiquitous Language (terms mean different things to different contributors). The fix is decomposition along bounded context boundaries: Order Lifecycle service, Pricing service, Fulfillment service, Notification service. Each gets a clear owner, a consistent language, and independent deployment.

---

## Q4: You are consulting for a company that is about to start a microservices initiative. They ask: "Should we focus on getting our Entity/Value Object patterns right, or should we focus on something else first?" What is your recommendation?

### Key Points (self-grade checklist)
- [ ] Recommends focusing on Strategic DDD (boundaries) before Tactical DDD (internal patterns)
- [ ] Explains that strategic design (bounded contexts, context maps, subdomains) is more important and harder to fix later
- [ ] Notes that a poorly-drawn boundary costs years to fix; a poorly-designed aggregate costs days
- [ ] Uses the analogy: furnishing rooms before deciding the floor plan
- [ ] Suggests Event Storming as the tool for strategic design discovery

### Red Flags
- Recommending tactical patterns (entities, value objects) as the starting point
- Treating DDD as primarily about code patterns
- Not distinguishing between the cost of fixing boundary errors vs. internal modeling errors

### Reference Answer
Focus on Strategic DDD first — specifically, identifying your bounded contexts and their relationships. Tactical patterns (Entities, Value Objects, Repositories) are useful but secondary. The distinction in cost is dramatic: a poorly-drawn boundary forces months or years of rework (merging services back, coordinating teams, migrating data). A poorly-designed aggregate or value object costs days to refactor. It is like deciding which rooms to furnish before you have a floor plan. Use Event Storming to discover bounded contexts, then build a context map showing relationships. Only after boundaries are stable should teams invest deeply in tactical modeling within each context.

---

## Q5: A developer says: "Our bounded context is the same as our database schema — the Billing context has the billing schema." Is this correct? What nuance is being missed?

### Key Points (self-grade checklist)
- [ ] Clarifies that a bounded context is NOT a database schema (though it often has its own)
- [ ] Explains bounded context is a linguistic and model boundary — about meaning, not storage
- [ ] Notes that a bounded context could have multiple schemas, or share a schema during transition
- [ ] The defining characteristic is consistent language and model, not physical database boundaries
- [ ] Acknowledges that in a well-designed system, they often do align — but the causality flows from context to schema, not the other way

### Red Flags
- Agreeing that context = schema
- Not explaining what a bounded context actually IS (a linguistic boundary)
- Confusing the artifact (schema) with the concept (semantic model boundary)

### Reference Answer
Close, but causality is reversed. A bounded context is a linguistic boundary — within it, every term has one precise meaning in the Ubiquitous Language, and the domain model is internally consistent. The schema is one artifact that lives within the context, not the definition of it. A bounded context could have multiple schemas (operational + analytics), or temporarily share a schema during migration. The correct framing is: "The Billing bounded context defines what 'account,' 'invoice,' and 'payment' mean. It owns a database schema shaped to serve those concepts. The schema reflects the context's model — the model does not derive from the schema." In a well-designed system they align, but understanding the distinction prevents schema-driven thinking from corrupting your domain modeling.

---

## Q6: Two teams are in a heated debate. Team A owns Inventory and Team B owns Order Management. They disagree on what "reservation" means — Team A says it is a temporary hold on stock, Team B says it is a confirmed allocation to a specific order. How does DDD resolve this?

### Key Points (self-grade checklist)
- [ ] Explains that this is exactly why bounded contexts exist — the same word has different meanings
- [ ] Both definitions are correct within their respective contexts
- [ ] Each team should use "reservation" with their own definition inside their context
- [ ] At the boundary between contexts, explicit translation (or distinct event names) resolves ambiguity
- [ ] This is the Ubiquitous Language in action — terms are precise within a context, not globally

### Red Flags
- Trying to create one "correct" global definition
- Suggesting the teams compromise on a shared definition
- Treating this as a conflict to resolve rather than a boundary to acknowledge

### Reference Answer
DDD resolves this by acknowledging that both are correct — within their respective bounded contexts. In the Inventory context, "reservation" means a temporary hold on physical stock (may expire if not confirmed). In the Order Management context, "reservation" means a confirmed allocation tied to a specific order. Both teams use their own definition internally, with full precision in their Ubiquitous Language. At the integration boundary, we make the distinction explicit: Inventory might publish "StockHeld" events while Order Management publishes "AllocationConfirmed" events — different names that eliminate ambiguity. The key insight: forcing one global definition creates the God Object problem; respecting linguistic boundaries keeps both models clean.

---

## Q7: You are advising a company with a single large monolith. They want to extract 3 microservices simultaneously from different parts of the codebase. Each team plans to define their bounded context independently without coordinating with the others. What is the risk?

### Key Points (self-grade checklist)
- [ ] Risk of overlapping or conflicting contexts — without a shared context map, teams may claim the same concepts
- [ ] Teams may create services that span contexts or split one context into multiple services
- [ ] Without strategic coordination, the resulting architecture may not compose coherently
- [ ] Recommends establishing a shared context map first, showing all contexts and their relationships
- [ ] Notes that boundaries should be defined collaboratively (Event Storming) before teams work independently on implementation

### Red Flags
- Saying independent definition is fine because "teams should be autonomous"
- Not recognizing the coordination needed at the strategic level
- Confusing tactical autonomy (how to build within a context) with strategic coordination (where boundaries are)

### Reference Answer
The risk is that without a shared context map, teams draw overlapping boundaries. Team A's "Customer Service" might claim responsibility for data that Team B's "Account Service" also claims. Or two teams model the same concept differently without defining how to translate at the boundary, creating runtime integration failures. Strategic DDD requires coordination: before any team starts implementation, run a collaborative Event Storming to discover bounded contexts as a shared exercise, then build a context map showing relationships (who is upstream, who is downstream, where ACLs are needed). Once boundaries are agreed, each team has full autonomy within their context. Strategic alignment, tactical autonomy — not the reverse.

---

## Q8: Your company has decided that "microservices = DDD." Every new service must follow all DDD tactical patterns: aggregates, repositories, domain events, specifications. A simple CRUD API for managing feature flags is being designed with full DDD complexity. Critique this approach.

### Key Points (self-grade checklist)
- [ ] Distinguishes Strategic DDD (always valuable) from Tactical DDD (context-dependent)
- [ ] Notes that tactical patterns are not appropriate for every service — they add complexity that must be justified
- [ ] Identifies the feature flag service as likely a Generic or Supporting subdomain where simple CRUD is appropriate
- [ ] Explains that DDD tactical investment should be proportional to domain complexity (Core > Supporting > Generic)
- [ ] Notes that DDD is about aligning software with business reality, not about mandating patterns everywhere

### Red Flags
- Agreeing that all services need full DDD patterns
- Not connecting investment level to subdomain classification
- Treating DDD as an all-or-nothing methodology

### Reference Answer
DDD tactical patterns are powerful but not universal. A feature flag service is likely a Generic subdomain — it is a solved problem with simple semantics (CRUD key-value pairs with targeting rules). Applying full aggregate/repository/domain-events machinery adds complexity without value when the domain is simple. DDD's strategic insight (bounded contexts, subdomains) applies everywhere. Its tactical patterns (aggregates, rich domain models) apply to Core domain contexts where the domain is genuinely complex and competitive differentiation matters. The investment should be proportional: Core domains get rich DDD modeling, Supporting domains get adequate solutions, Generic domains get the simplest thing that works. DDD is about aligning software with the domain — sometimes the domain IS simple.

---

## Q9: You are mapping your company's architecture to bounded contexts and discover that one microservice (the "Platform Service") is consumed by 12 other services and contains logic for authentication, authorization, rate limiting, and audit logging. Is this one bounded context or multiple?

### Key Points (self-grade checklist)
- [ ] Identifies these as likely multiple bounded contexts crammed into one service
- [ ] Authentication and Authorization have different languages (credentials vs. permissions)
- [ ] Rate limiting is an infrastructure concern, not a domain concept
- [ ] Audit logging is a cross-cutting concern with its own persistence model
- [ ] Recommends evaluating whether these should be separate services or at minimum separate modules within the service

### Red Flags
- Accepting "Platform Service" as one context because it is one service
- Not analyzing whether the internal concepts have different languages
- Treating all "platform" capabilities as naturally belonging together

### Reference Answer
This is almost certainly multiple bounded contexts in one service. Authentication (credentials, MFA, sessions), Authorization (roles, permissions, policies), Rate Limiting (quotas, throttle rules), and Audit Logging (event records, retention policies) have different languages, different change drivers, and different consumers. Auth changes when you add OAuth providers; authorization changes when permission models evolve; rate limiting changes with traffic patterns; audit logging changes with compliance requirements. A microservice should align 1:1 with a bounded context. I would recommend splitting into at least Identity (authn), Authorization (authz), and separating rate limiting and audit as infrastructure capabilities. Each can evolve independently with a dedicated team.

---

## Q10: An executive asks you: "We spent $2M on DDD training and bounded context workshops. Can you show me the ROI?" How do you frame the value of DDD's strategic design in business terms?

### Key Points (self-grade checklist)
- [ ] Frames DDD's value as preventing the most expensive architectural mistake: wrong boundaries
- [ ] Quantifies: wrong boundaries = services merged back (wasted months), distributed monolith (complexity without benefit), cross-team coordination overhead
- [ ] Connects to concrete metrics: reduced time-to-market (features touch fewer services), fewer production incidents from coupling
- [ ] Notes that DDD's real value is alignment between software and business — changes in business translate directly to changes in one service
- [ ] Mentions that the alternative (building without domain understanding) has a well-documented failure rate

### Red Flags
- Unable to connect DDD to business outcomes
- Framing it as a technical exercise rather than a business-alignment tool
- Promising specific ROI numbers without relating to actual metrics

### Reference Answer
The ROI of DDD is in avoiding the most expensive architectural mistakes. Without bounded contexts, teams draw service boundaries wrong — leading to distributed monoliths (paying for distributed-system complexity while gaining no autonomy) or services that must be merged back (months of wasted work). With DDD: (1) Features map to one service (faster delivery — measure via cycle time reduction). (2) Teams own clear boundaries (fewer cross-team dependencies — measure via inter-team coordination meetings). (3) Changes in business translate to changes in one codebase (reduced regression risk — measure via incident rate). The alternative — decomposing without domain understanding — has a documented pattern of producing systems that are more expensive to change than the monolith they replaced. DDD is insurance against building the wrong thing at the wrong boundaries.

---
