# Test — Modularity, Coupling, Cohesion, Connascence

> Source: *Fundamentals of Software Architecture*, Ch. 3
> Questions: 10 scenario-based

---

## Q1: You inherit a legacy system where a single "Utils" class is imported by 80% of the codebase. Developers complain it's hard to change anything without breaking something else. Diagnose the problem using modularity concepts, and propose a remediation strategy.

### Key Points (self-grade checklist)
- [ ] Identify the Utils class as having coincidental cohesion (unrelated methods dumped together)
- [ ] Identify extremely high afferent coupling (Ca) — many modules depend on it
- [ ] Recognize it's in the Zone of Pain: concrete and stable (everyone depends on it, but it has no abstraction layer)
- [ ] Propose decomposition: group related methods into purpose-specific modules with functional cohesion
- [ ] Discuss incremental migration strategy (introduce new modules, deprecate Utils, migrate consumers gradually)

### Red Flags
- Suggesting to just "refactor the Utils class" without articulating why it's problematic in modularity terms
- Not recognizing the Zone of Pain pattern
- Proposing a big-bang rewrite instead of incremental decomposition

### Reference Answer
This is a textbook Zone of Pain situation: a concrete module (no abstraction) with extremely high afferent coupling (Ca). The Utils class has coincidental cohesion — its methods are unrelated but co-located by convenience. The fix is to decompose it into functionally cohesive modules (StringFormatting, DateConversion, ValidationHelpers), introduce interfaces where appropriate to move toward the healthy diagonal (stable + abstract), and migrate consumers incrementally. Each new module should have a single reason to change, and the old Utils class gets deprecated once empty.

---

## Q2: Two microservices both check `if (status == 3)` to determine if a payment failed. What type of connascence is this, why is it dangerous across service boundaries, and how would you fix it?

### Key Points (self-grade checklist)
- [ ] Identify as connascence of meaning (CoM) — agreement on what magic values mean
- [ ] Explain why it's especially dangerous across service boundaries (no compiler enforcement, silent breakage)
- [ ] Propose converting to connascence of name (shared enum, schema definition, or domain event like PaymentFailed)
- [ ] Reference the rule: weaken strength (meaning -> name) or reduce degree (fewer touchpoints)
- [ ] Mention that tooling can track connascence of name but not connascence of meaning

### Red Flags
- Not being able to name the specific connascence type
- Suggesting "just document what the numbers mean" without changing the coupling type
- Not recognizing that crossing service boundaries makes any connascence more dangerous (locality rule)

### Reference Answer
This is connascence of meaning — two services agree on an implicit convention that `3` means "payment failed." It's particularly dangerous across service boundaries because there's no compiler or type system enforcing the agreement; one team can change the mapping and the other won't know until production breaks. The fix is to convert it to connascence of name: define a shared contract (an enum type in an API schema, a protobuf enum, or a named domain event `PaymentFailed`) so that both services reference a name rather than a magic number. Tooling can then track and enforce the dependency.

---

## Q3: Your team is debating whether to extract a shared library used by three services. The library contains authentication logic, string utilities, and date formatting. What modularity principles guide your decision?

### Key Points (self-grade checklist)
- [ ] The shared library likely has logical cohesion (grouped by "shared" rather than purpose) — needs decomposition
- [ ] Extracting it increases afferent coupling (Ca) for the library — it must be very stable
- [ ] Consider splitting into separate libraries by functional cohesion: auth lib, string lib, date lib
- [ ] Evaluate instability: a shared auth library should have low instability (stable, abstract) since many depend on it
- [ ] Discuss the trade-off: shared library reduces duplication but creates coupling — DRY vs. independence

### Red Flags
- Treating "share everything" or "share nothing" as absolute rules
- Not recognizing that a shared library with mixed concerns has the same problem as a Utils class
- Ignoring the stability implications of a highly depended-upon module

### Reference Answer
The library as described has logical cohesion — things grouped because they're "shared," not because they belong together. I'd split it into functionally cohesive libraries: an auth library (security concern), a string utilities library, and a date formatting library. Each should be evaluated independently: the auth library will have high afferent coupling, so it needs strong abstraction (interface-based) and high stability — you can't break 3 services with an auth change. The utility libraries should be small, stable, and independently versioned. The broader question is whether shared libraries are the right mechanism at all, or whether each service should own its own copy to maximize independence.

---

## Q4: A developer says "Our module has great cohesion — everything that runs at startup is together in the InitModule." Challenge this claim using the cohesion spectrum.

### Key Points (self-grade checklist)
- [ ] Identify this as temporal cohesion (related only by when it executes, not by purpose)
- [ ] Explain that temporal cohesion is weak — it's near the bottom of the quality spectrum
- [ ] Contrast with functional cohesion: a StartupModule that only handles application lifecycle is better
- [ ] Point out that "everything at startup" likely includes unrelated concerns (DB init, cache warming, config loading)
- [ ] Suggest refactoring: each concern gets its own module, and a thin orchestrator calls them in order

### Red Flags
- Agreeing that co-location by timing equals good cohesion
- Not knowing the cohesion spectrum or where temporal falls
- Unable to articulate what functional cohesion would look like for this case

### Reference Answer
That's temporal cohesion — things grouped because they execute at the same time, not because they're conceptually related. It's one of the weaker forms. An InitModule containing database connection setup, cache warming, feature flag loading, and logging configuration has no functional relationship between those concerns. If your database configuration changes, you're editing the same module as your logging setup. I'd refactor to functionally cohesive modules (DatabaseModule, CacheModule, ConfigModule) each responsible for their own initialization, then have a thin startup orchestrator invoke them in the right order. Now each module has one reason to change.

---

## Q5: You're measuring the health of your codebase and find a module with Instability (I) = 0.0 and Abstractness (A) = 0.0. What does this tell you, and what's the risk?

### Key Points (self-grade checklist)
- [ ] I=0 means purely stable (everyone depends on it, it depends on nothing) — high Ca, zero Ce
- [ ] A=0 means purely concrete (no interfaces or abstractions)
- [ ] This puts it squarely in the Zone of Pain (distance D = |0 + 0 - 1| = 1.0, maximum distance)
- [ ] The risk: it's hard to change (many dependents) AND has no abstraction layer to protect consumers from changes
- [ ] Solution: introduce abstractions (interfaces) to increase A toward the main sequence

### Red Flags
- Not recognizing Zone of Pain from the metrics
- Confusing instability with fragility
- Not knowing what the main sequence is or how distance is calculated

### Reference Answer
This module sits at the worst possible position — the Zone of Pain. Instability of 0 means everyone depends on it (high Ca, zero Ce). Abstractness of 0 means it's entirely concrete — no interfaces shielding consumers from implementation details. The distance from the main sequence is 1.0 (maximum). The risk: when you inevitably need to change this module (bug fix, new requirement), every consumer is directly coupled to concrete implementation and may break. The remedy is introducing interfaces (raising A toward 1.0) so consumers depend on abstractions rather than implementations, moving the module toward the healthy diagonal.

---

## Q6: During a code review, you notice that two services serialize/deserialize using a custom binary format they both implement independently. What connascence type is this, and what's your recommendation?

### Key Points (self-grade checklist)
- [ ] Identify as connascence of algorithm (CoA) — both must implement the same serialization algorithm
- [ ] Explain the danger: if one side updates the algorithm, the other silently produces corrupt data
- [ ] The locality rule makes this worse: across services, there's no shared compile step to catch drift
- [ ] Options: extract to a shared library (reduces locality, makes it connascence of name on the library), or switch to a standard format (JSON, protobuf) with schema validation
- [ ] Preference for schema-validated standard formats that make the contract explicit and tooling-verifiable

### Red Flags
- Confusing this with connascence of meaning or type
- Suggesting "just document the format" without structural change
- Not considering that standard formats with schema validation are superior to custom formats

### Reference Answer
This is connascence of algorithm — both services must independently implement the same binary serialization logic, and if either drifts, data corruption occurs silently. Across service boundaries (bad locality), this is extremely dangerous because there's no shared compilation or type check. I'd recommend switching to a schema-validated standard format (protobuf, Avro, or JSON Schema) that makes the contract explicit, versioned, and tooling-verifiable. If the custom format exists for performance reasons, at minimum extract it to a shared library so changes happen in one place, converting algorithm connascence to name connascence on the library dependency.

---

## Q7: A team argues that their microservices are "loosely coupled" because they communicate via REST APIs. But every time Service A's response format changes, Services B, C, and D break. What's actually happening?

### Key Points (self-grade checklist)
- [ ] REST doesn't automatically mean loose coupling — they have strong connascence across boundaries
- [ ] Likely connascence of type (CoT) and possibly position (CoP) if consumers parse responses positionally
- [ ] The high degree (3 consumers) makes this urgent per the third rule of connascence
- [ ] Suggest consumer-driven contracts (Pact), tolerant reader pattern, or schema versioning
- [ ] Distinction: the transport mechanism (REST) doesn't determine coupling strength — the contract's rigidity does

### Red Flags
- Equating REST with loose coupling
- Not identifying the specific connascence types at play
- Suggesting the fix is "better documentation" rather than structural changes to the contract

### Reference Answer
They're confusing transport mechanism with coupling strength. Using REST doesn't make you loosely coupled — the coupling lives in the contract, not the protocol. They have connascence of type (response shape expectations) with high degree (3 consumers), violating the locality rule (across services). I'd introduce contract versioning (breaking changes get new API versions), adopt the tolerant reader pattern (consumers ignore fields they don't understand), and implement consumer-driven contract testing (Pact) so Service A knows what B, C, and D actually depend on. The goal is to reduce the contract surface that constitutes coupling.

---

## Q8: You're decomposing a monolith and must decide: should OrderValidation live in the same module as OrderProcessing, or be a separate module? Walk me through your reasoning using cohesion and coupling.

### Key Points (self-grade checklist)
- [ ] Assess cohesion: are validation and processing functionally related (both about Orders) or coincidentally co-located?
- [ ] Consider sequential/communicational cohesion: validation output feeds processing input — this suggests they belong together
- [ ] Assess coupling implications of splitting: would they need to share data structures, call each other synchronously?
- [ ] Apply the change-cadence heuristic: do they change together or independently?
- [ ] If they always change together and share data, keeping them together gives higher cohesion without meaningful coupling reduction

### Red Flags
- Defaulting to "always split for smaller modules" without analyzing the trade-offs
- Not considering that splitting tightly coupled code just creates distributed coupling
- Ignoring the practical test: do they change at the same time for the same reasons?

### Reference Answer
I'd ask three questions: (1) Do they change together? If every time validation rules change, processing logic also changes, they have sequential cohesion and belong together. (2) Would splitting them create high coupling? If the separate ValidationModule needs OrderProcessing's internal data structures, splitting just moves complexity across a boundary. (3) What's the independent scaling/deployment need? If none, keeping them together in a single Order module gives functional cohesion without coupling costs. My default: keep them together unless they have demonstrably different change cadences, different scalability needs, or different team ownership.

---

## Q9: Your architecture has a "data transfer object" (DTO) that's shared across 12 services. Every time a field is added, all 12 services must update. Analyze this using the three rules of connascence, and propose a path forward.

### Key Points (self-grade checklist)
- [ ] Identify connascence of type (CoT) with extremely high degree (12 services)
- [ ] Apply Rule 1 (strength): type connascence is relatively weak, but still painful at this degree
- [ ] Apply Rule 2 (locality): across 12 services, even weak connascence is dangerous
- [ ] Apply Rule 3 (degree): 12 touchpoints makes coordination combinatorially expensive
- [ ] Solutions: per-service DTOs with mapping, tolerant reader pattern, or event-carried state transfer to break the shared type

### Red Flags
- Not applying all three rules systematically
- Suggesting "just version the DTO" without addressing the fundamental degree problem
- Not recognizing that a shared DTO across 12 services is a distributed monolith smell

### Reference Answer
By the three rules: Strength — it's connascence of type, which is moderate. Locality — spanning 12 services makes even moderate strength dangerous. Degree — 12 touchpoints means every change requires coordinating 12 teams. The degree and locality make this urgent despite the moderate strength. The fix: break the shared DTO. Each service should define its own representation of the data it needs (per-service DTOs), accepting only the fields it cares about (tolerant reader). Alternatively, move to event-carried state transfer where each service maintains its own projection of the data. Either approach converts one high-degree coupling into twelve independent, locally-managed data models.

---

## Q10: During a modernization effort, you discover that a COBOL batch job and a Java service both hardcode the same business rule: "orders over $10,000 require manager approval." Neither references the other. How do you categorize this dependency, and what's your remediation strategy?

### Key Points (self-grade checklist)
- [ ] Identify as connascence of meaning (CoM) — implicit agreement on a business rule threshold
- [ ] Note it's also arguably connascence of values (CoV) — the $10,000 must match in both places
- [ ] Extremely dangerous because neither system knows the other exists — no tooling can detect drift
- [ ] Remediation: extract the rule to a single authoritative source (rules engine, shared config, domain service)
- [ ] This is a textbook "legacy modernization pain" — exactly what the study material warns about

### Red Flags
- Not recognizing this as connascence (since there's no direct dependency between the systems)
- Suggesting to "just make sure both are updated" without structural change
- Not appreciating that this kind of hidden coupling is the most dangerous kind

### Reference Answer
This is connascence of meaning — both systems independently encode the business rule that "$10,000 = requires approval" without any structural link between them. It's invisible to tooling, undetectable by compilers, and will drift silently when one side changes and the other doesn't. This is the exact legacy modernization pain the study material highlights. The fix: extract the business rule to a single authoritative source — a rules engine, a configuration service, or a domain service that both systems query. This converts invisible connascence of meaning into explicit connascence of name (both reference "ApprovalThresholdService"), making the dependency visible, trackable, and maintainable.

---
