# Test — DDD: Context Mapping

> Source: *Domain-Driven Design Distilled* — Vaughn Vernon, Ch. 4
> Questions: 10 scenario-based

---

## Q1: Your new Order Service needs customer data from a 20-year-old mainframe. The mainframe returns EBCDIC-encoded strings with packed-decimal amounts and region-encoded customer IDs (e.g., "NE-00042387"). How should the Order Service consume this data without corrupting its clean domain model?

### Key Points (self-grade checklist)
- [ ] Recommends an Anti-Corruption Layer (ACL) between the Order Service and the mainframe
- [ ] The ACL translates mainframe data (EBCDIC, packed decimals, region-encoded IDs) into clean domain objects (UUIDs, Money value objects)
- [ ] The Order Service speaks only its Ubiquitous Language — it never sees mainframe encoding
- [ ] Identifies the mainframe as upstream Big Ball of Mud
- [ ] Notes that without the ACL, legacy terminology and structure gradually infect the clean codebase

### Red Flags
- Putting translation logic directly in the Order Service
- Accepting mainframe data formats in the domain model "for now"
- Not identifying the need for a translation boundary

### Reference Answer
The Order Service must NEVER see EBCDIC strings or region-encoded IDs. I would place an Anti-Corruption Layer between them. The ACL translates: `NE-00042387` becomes a clean `CustomerId` UUID, packed-decimal amounts become `Money` value objects, EBCDIC strings become UTF-8. The Order Service communicates with the ACL using its own Ubiquitous Language — clean types, meaningful names. The mainframe is an upstream Big Ball of Mud; without the ACL, its encoding conventions and legacy naming gradually leak into the new codebase until the Order Service mirrors the mainframe's mess. The ACL is the one place where messy translation lives, keeping both sides clean.

---

## Q2: Your company integrates with Stripe for payment processing and with an internal Policy Admin system for insurance data. For Stripe, you accept their API model directly in your code. For Policy Admin, you build a translation layer. Explain why the strategy differs using context mapping terminology.

### Key Points (self-grade checklist)
- [ ] Stripe integration is a Conformist relationship — Stripe is upstream, you have no influence, and their model is well-designed
- [ ] Policy Admin integration uses an ACL — the internal system's model is messy/misaligned with your needs
- [ ] The decision depends on whether the upstream model would corrupt your domain if accepted directly
- [ ] Conformist is acceptable when the upstream model is clean and well-documented (Stripe's API is excellent)
- [ ] ACL is necessary when upstream model is legacy, convoluted, or semantically different from your domain

### Red Flags
- Treating all integrations identically
- Not articulating when Conformist is acceptable vs. when ACL is needed
- Building ACLs for clean external APIs (over-engineering)

### Reference Answer
These are different context mapping relationships that warrant different strategies. Stripe is a Conformist relationship: they are upstream, we have zero influence over their API design, but their model is clean, well-documented, and semantically reasonable. Conforming to it does not corrupt our domain model — a Stripe `PaymentIntent` maps cleanly to our concept of a payment. Policy Admin uses an ACL: it is an internal upstream system with legacy data structures, convoluted field encodings, and semantics that do not match our Ubiquitous Language. Accepting its model directly would force legacy concepts into our clean code. The decision rule: if the upstream model would corrupt your domain understanding, build an ACL. If it is well-designed and alignable, conforming is pragmatic and avoids translation overhead.

---

## Q3: Two internal teams (Claims and Underwriting) need to evolve their shared integration rapidly. They are tightly coupled in roadmap and success — a failure in either blocks the other. What context mapping relationship is this, and what are the risks as the organization scales?

### Key Points (self-grade checklist)
- [ ] Identifies this as a Partnership relationship — mutual dependency, mutual scheduling, succeed or fail together
- [ ] Notes it requires high trust and constant communication between teams
- [ ] Warns that Partnership becomes expensive at scale (coordination overhead grows)
- [ ] Suggests this may need to evolve into Customer-Supplier or OHS as the organization grows
- [ ] Notes that if trust or communication breaks down, the partnership becomes a bottleneck

### Red Flags
- Suggesting Partnership scales well
- Not identifying the coordination cost
- Recommending they merge into one team without considering other options

### Reference Answer
This is a Partnership — the two teams are mutually dependent, co-evolve their interface, and succeed or fail together. It works when both teams are small, colocated, and highly communicative. The risk: Partnership is rare in practice at scale because the coordination cost grows linearly with team size and inversely with communication bandwidth. As the organization adds more people or becomes distributed, the tight coupling creates a scheduling bottleneck — neither team can release without the other's agreement. At that point, consider evolving toward Customer-Supplier (one team's needs lead, the other accommodates) or Open Host Service (one team publishes a stable API that the other consumes without coordination). Partnership is powerful for co-creating, but expensive to sustain.

---

## Q4: Your platform team provides authentication, authorization, rate limiting, and logging capabilities consumed by 15 other teams. Currently each consumer negotiates individual integrations. What relationship type should the platform team adopt, and how?

### Key Points (self-grade checklist)
- [ ] Recommends Open Host Service (OHS) with a Published Language — a well-defined, versioned API serving multiple consumers
- [ ] Notes that point-to-point negotiations with 15 teams do not scale
- [ ] The API should be designed as a product — versioned, documented, backward-compatible
- [ ] Paired with a Published Language (JSON Schema, Protobuf, OpenAPI spec) for formal contracts
- [ ] Consumers should not need to negotiate; the OHS serves general-purpose needs

### Red Flags
- Suggesting the platform team maintain 15 different integration contracts
- Not recognizing the one-to-many pattern as OHS
- Proposing that consumers conform without the platform team investing in good API design

### Reference Answer
The platform team should adopt Open Host Service with a Published Language. Instead of 15 bilateral negotiations, they design their API as a product: versioned (v1, v2), documented (OpenAPI spec), backward-compatible (expansion over breaking changes), and general-purpose (serving common patterns, not individual consumer quirks). The Published Language (Protobuf schemas, JSON Schema, or event formats) makes the contract machine-readable and enforceable. Consumers integrate against the published interface without needing to talk to the platform team for each integration. This is the scalable model: one well-designed API serving N consumers vs. N point-to-point negotiations that consume the platform team's bandwidth.

---

## Q5: During a context mapping exercise, you identify that a Reporting context simply accepts whatever data format the upstream services provide — no translation, no model of its own. An architect asks: "Is that wrong?" What is your assessment?

### Key Points (self-grade checklist)
- [ ] Identifies this as a Conformist relationship — downstream accepts upstream model as-is
- [ ] Notes this is VALID for Reporting because it has no complex domain logic to corrupt
- [ ] Reporting just displays data — the upstream model leaking in does not damage domain integrity
- [ ] Contrasts with contexts that HAVE complex domain logic (where conformity would be harmful)
- [ ] Acknowledges that the Conformist choice should be deliberate and documented, not accidental

### Red Flags
- Saying Conformist is always wrong
- Recommending an ACL for Reporting without justification
- Not recognizing that the "is this harmful?" test is what matters

### Reference Answer
This is a Conformist relationship, and it is perfectly valid for Reporting. The ACL exists to protect a clean domain model from upstream corruption. Reporting has no complex domain logic — it aggregates and displays data. Accepting the upstream model directly does not damage anything because there is no domain model to corrupt. The translation cost of an ACL is not justified when the downstream context is a thin presentation layer. The key test: "Would accepting the upstream model compromise our ability to reason about our domain?" For Reporting, the answer is no. For a Claims processing context with complex adjudication rules, the answer would be yes — and there you need the ACL. The choice should be deliberate and documented on the context map, not accidental.

---

## Q6: You are drawing a context map for your organization. An architect asks: "The mainframe talks to 8 systems. Do we need 8 separate ACLs?" How do you decide?

### Key Points (self-grade checklist)
- [ ] Not necessarily — depends on whether each downstream system needs different translations
- [ ] If multiple systems need the same translation, a shared ACL (gateway) may work
- [ ] If each system needs different subsets of data with different semantic mappings, separate ACLs
- [ ] Each ACL should be owned by the downstream team (they know what translation they need)
- [ ] Considers a shared "mainframe gateway" as the ACL that presents a clean OHS to all consumers

### Red Flags
- Saying you always need one ACL per consumer
- Building one massive ACL that serves all 8 systems (becomes its own monolith)
- Having the mainframe team own the ACL (wrong ownership — downstream should own)

### Reference Answer
It depends on whether the 8 systems need the same view of mainframe data or different views. Pattern 1: If most systems need similar data with similar translations, build a mainframe gateway that presents a clean Open Host Service — one ACL translating mainframe concepts into a general-purpose API that multiple consumers share. Pattern 2: If each system needs fundamentally different translations (different fields, different semantic interpretations), each builds its own ACL tuned to its needs. In practice, a hybrid often works: a shared gateway handles common translations, and individual teams add their own thin ACL for context-specific semantic mapping. Each ACL should be owned by its downstream consumer — they understand what translation their domain needs.

---

## Q7: Two teams have decided to share a small "Money" value object library rather than each maintaining their own implementation. Under what conditions is this Shared Kernel appropriate, and what warning signs indicate it is becoming dangerous?

### Key Points (self-grade checklist)
- [ ] Shared Kernel is appropriate when the shared concept is small, stable, and truly identical in both contexts
- [ ] Money (amount + currency + rounding rules) is a good candidate — universally understood, rarely changes
- [ ] Warning signs: the kernel grows beyond a handful of classes, changes require multi-team coordination frequently, teams disagree on behavior
- [ ] Must be versioned with semver and both teams must be in the CI pipeline for the kernel
- [ ] If it grows to 20+ classes or changes monthly, the contexts have diverged and the kernel should be dissolved

### Red Flags
- Advocating Shared Kernel for large or frequently-changing models
- Not setting explicit size and change-frequency limits
- Not requiring both teams to test and version the kernel

### Reference Answer
Shared Kernel is appropriate for Money because it is small (2-3 classes), stable (arithmetic rules do not change), and genuinely identical in both contexts — both teams mean exactly the same thing by "Money." The kernel should be versioned (semver), published as a library, and both teams must run their CI against it. Warning signs it is becoming dangerous: the kernel grows past a handful of classes, changes require scheduling between teams more than quarterly, or the teams start disagreeing about behavior (one wants BigDecimal precision, the other wants floating point). At that point, the kernel is creating coupling rather than eliminating duplication — dissolve it and let each team maintain their own implementation. The whole point of Shared Kernel is small + stable; if either condition fails, separate.

---

## Q8: Your organization is considering a "Separate Ways" relationship between the Billing context and the Inventory context — each will maintain its own product catalog rather than integrating. A business stakeholder is alarmed: "Won't they get out of sync?" How do you justify this decision?

### Key Points (self-grade checklist)
- [ ] Explains "Separate Ways" means integration cost exceeds duplication cost for this particular case
- [ ] Each context only needs a thin slice of product data relevant to its purpose (Billing: price; Inventory: weight/dimensions)
- [ ] Getting "out of sync" on shared fields (product name) is acceptable if it only matters for display
- [ ] The alternative (integration) means tight coupling, coordination overhead, and potential cascading failures
- [ ] Chosen deliberately based on cost-benefit analysis, documented on the context map

### Red Flags
- Not addressing the stakeholder's concern about synchronization
- Choosing Separate Ways for data that must be consistent (like pricing)
- Not articulating the cost of the integration alternative

### Reference Answer
Separate Ways is a deliberate choice when integration cost exceeds duplication cost. Billing needs product prices; Inventory needs product dimensions and weight. These are different views of "product" with different change drivers. Integrating them means: building and maintaining a sync mechanism, handling failures when one system is down, and coupling their release schedules. The duplication cost is low: if product name changes in one and not the other for a few hours, no business harm occurs. However, this would NOT be appropriate if both systems needed guaranteed-consistent pricing — there, a single source of truth is essential. I would document on the context map why Separate Ways was chosen and under what conditions it should be revisited.

---

## Q9: You have drawn a context map showing all integrations. The VP of Engineering looks at it and says: "This is just a system diagram. What is the value beyond what I already see in our architecture diagram?" How do you explain the unique value of a context map?

### Key Points (self-grade checklist)
- [ ] Context maps show power dynamics and relationship types, not just data flows
- [ ] System diagrams show "A calls B"; context maps show "A conforms to B's model" or "A protects itself from B with an ACL"
- [ ] Context maps reveal where teams have leverage, where they are constrained, and where translation costs exist
- [ ] They inform strategic decisions: where to invest in ACLs, where partnerships are sustainable, where conformity is risky
- [ ] The map is about organizational relationships as much as technical ones

### Red Flags
- Not distinguishing from a standard architecture diagram
- Describing it as purely a technical artifact
- Not connecting to team dynamics and power relationships

### Reference Answer
A system architecture diagram shows boxes and arrows — "Service A calls Service B." A context map adds the critical dimension of power dynamics and relationship semantics. It shows: "Our Claims team CONFORMS to the mainframe's model (no leverage, high pain)" or "Policy Admin provides an Open Host Service to 5 consumers (one-to-many, versioned)" or "We protect ourselves from the legacy CRM with an ACL (translation boundary)." These labels inform strategic decisions: where should we invest in building ACLs? Which partnerships are becoming unsustainable at our scale? Where are teams stuck conforming to a bad upstream model? The context map is as much an organizational power map as a technical diagram — it makes implicit dependencies and constraints explicit and actionable.

---

## Q10: You are modernizing a mainframe that serves as the upstream source of truth for 12 downstream systems. All 12 currently conform to the mainframe's data model. As you plan the migration, what is your context mapping strategy for managing the transition?

### Key Points (self-grade checklist)
- [ ] Identifies current state: mainframe is upstream Big Ball of Mud, all 12 are Conformists
- [ ] First move: introduce ACLs between critical downstream systems and the mainframe to protect them
- [ ] As new services are extracted from the mainframe, they become new upstream contexts with OHS
- [ ] Gradually, downstream systems migrate from conforming to the mainframe to consuming new services
- [ ] The mainframe transitions from "upstream source of truth" to "legacy system behind ACL" to "retired"

### Red Flags
- Trying to add clean interfaces to the mainframe itself (Big Ball of Mud cannot be restructured internally)
- Not planning the transition of downstream systems from old-upstream to new-upstream
- Cutting over all 12 systems simultaneously

### Reference Answer
Current state: mainframe is upstream Big Ball of Mud, 12 systems conform. Target state: new services are upstream with Open Host Service interfaces, 12 systems consume them cleanly. Transition strategy: Phase 1 — introduce ACLs between the highest-value downstream systems and the mainframe. This immediately protects them from mainframe model corruption. Phase 2 — as bounded contexts are extracted via Strangler Fig, the new services expose OHS interfaces. Phase 3 — migrate downstream consumers one by one from mainframe-conformist to new-service-consumer (through their existing ACL, then removing it once the new upstream is clean). Phase 4 — mainframe traffic drops to zero for each capability; decommission progressively. The context map evolves from one massive upstream to a distributed set of clean OHS providers. Each downstream system transitions independently — no big-bang cutover.

---
