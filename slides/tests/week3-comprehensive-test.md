# Week 3 Comprehensive Test — Legacy Modernization & DDD

> Cross-cutting synthesis questions spanning all Week 3 topics
> Sources: Monolith to Microservices (Newman), DDD Distilled (Vernon), Event Storming, Strangler Fig, ACL, 7Rs
> Questions: 15 scenario-based, simulating a 45-minute architecture interview for legacy modernization

---

## Q1: You're brought in to modernize a 15-year-old monolithic ERP system for a manufacturing company. The system handles procurement, inventory, production scheduling, shipping, and invoicing — all in one codebase with a single Oracle database (400+ tables, 200+ stored procedures). The CTO gives you 18 months and says "microservices." Walk through your complete approach: how you'd identify bounded contexts, select which to extract first, choose the migration pattern, and handle the database.

### Key Points (self-grade checklist)
- [ ] Start with domain discovery (NOT code archaeology): run Event Storming workshops with domain experts to identify bounded contexts from the business perspective
- [ ] Identify candidate bounded contexts: procurement, inventory, production, shipping, invoicing — validate with context mapping (which talk to which, and how?)
- [ ] Prioritize extraction using Newman's criteria: team autonomy needs, deployment frequency requirements, risk/complexity, and data coupling difficulty
- [ ] Choose Strangler Fig pattern: incrementally extract one context at a time, routing traffic through an intermediary, rather than big-bang rewrite
- [ ] Database decomposition is the hardest part: start with schema separation (logical), then move to physical separation with sync via events/CDC
- [ ] Realistic 18-month expectation: 2-3 fully extracted bounded contexts, not the full system; set this expectation early with the CTO

### Red Flags
- Starting with code decomposition before understanding domain boundaries
- Proposing to extract all 5 areas simultaneously
- Ignoring the database — planning to keep the shared Oracle DB and just split the application code
- Promising full microservices in 18 months for a 400-table system

### Reference Answer
I'd start with 2-3 weeks of Event Storming: bring domain experts from each department into a room, map the full business process from purchase order to invoice. This reveals natural bounded contexts — where language changes, where handoffs happen, where separate teams think differently about the same data. Then context mapping: procurement and inventory share "stock item" but mean different things (procurement sees "thing to order," inventory sees "thing in a location") — that's a context boundary with a shared kernel or customer-supplier relationship. For extraction priority: I'd pick the context with highest change frequency and lowest data coupling — likely invoicing (high business value, fewer foreign keys to other contexts, clearest boundary). Migration pattern: Strangler Fig — put an HTTP interceptor in front of the monolith, route invoicing-related requests to the new service while everything else continues through the monolith. Database: first split the invoicing schema (views/synonyms maintain read access from the monolith during transition), then CDC from the monolith pumps needed reference data to the invoicing service's own database. 18-month target: invoicing fully extracted, inventory extraction in progress, production/procurement still in monolith but with clear seams identified.

---

## Q2: During Event Storming for a healthcare system, you discover that "Patient" means something different in three departments: Admissions (a person being registered), Clinical (a person receiving treatment with medical history), and Billing (an account with insurance and payment info). Apply DDD concepts to design the bounded contexts, context map, and integration patterns. How would the Anti-Corruption Layer protect each context's model?

### Key Points (self-grade checklist)
- [ ] Three bounded contexts with distinct Ubiquitous Languages: Admissions (Patient = registration + demographics), Clinical (Patient = medical record + treatment plan), Billing (Patient = account + insurance + charges)
- [ ] Context map relationships: Admissions is upstream (creates patients first), Clinical and Billing are downstream consumers
- [ ] Integration pattern: Admissions publishes "PatientRegistered" domain event; Clinical and Billing subscribe and create their own internal representations
- [ ] ACL in Clinical: translates Admissions' "Patient" into Clinical's "MedicalRecord" — maps only relevant fields, rejects any Admissions-specific concepts (insurance info) from leaking in
- [ ] ACL in Billing: translates Admissions' "Patient" into "BillingAccount" — maps demographics for invoicing, adds insurance linkage from its own sources
- [ ] Key principle: no context should be forced to use another context's model — the ACL is the translation boundary that preserves model integrity

### Red Flags
- Creating a single "Patient" service that all three departments share (ignoring the linguistic boundary)
- Not using ACLs — letting Clinical directly consume Admissions' data model
- Treating "Patient" as a single entity with a universal schema

### Reference Answer
"Patient" is three different domain concepts wearing the same name — a classic sign of bounded context boundaries. I'd model three contexts: Admissions Context (Patient = demographics, registration status, emergency contacts), Clinical Context (Patient = medical record, conditions, treatment history, allergies), Billing Context (Patient = billing account, insurance policies, charge history). Context map: Admissions is the upstream Conformist/Published Language — it publishes a standard "PatientRegistered" event. Clinical and Billing are downstream with ACLs. Clinical's ACL receives the registration event and translates it into a "MedicalRecord" creation — it takes name and DOB but explicitly ignores insurance fields (those aren't clinical concepts). Billing's ACL translates the same event into a "BillingAccount" — takes demographics for invoicing and independently enriches with insurance from its own verification system. The ACLs ensure that changes to Admissions' model (adding new registration fields) don't cascade into Clinical or Billing. Each context evolves independently, connected by thin domain events and protected by translation layers.

---

## Q3: You've decided to use the Strangler Fig pattern to extract a "Pricing" bounded context from a monolithic retail system. The monolith currently calculates prices using 15 stored procedures that reference 8 tables including promotions, customer tiers, regional tax rates, and product cost. Design the full extraction: how you intercept, how you handle the data dependencies, how you run both systems in parallel for validation, and how you cut over.

### Key Points (self-grade checklist)
- [ ] Intercept point: identify where price calculation is triggered (API endpoint, message, or internal call) — place a proxy/router at that point to redirect to new service
- [ ] Data dependencies: Pricing service needs promotions, customer tiers, tax rates, product cost — determine which data it OWNS vs. which it READS from other contexts
- [ ] Ownership analysis: Pricing likely owns promotion rules and tier calculations; tax rates come from a regulatory context; product cost comes from procurement
- [ ] Data strategy: Pricing owns its data locally; subscribes to events from other contexts (TaxRateChanged, ProductCostUpdated) to maintain local copies via ACL
- [ ] Parallel running (dark launch): route requests to BOTH monolith and new service, compare results, alert on discrepancies — build confidence before cutover
- [ ] Cutover strategy: progressive — route 1% → 10% → 50% → 100% of pricing requests to new service; keep monolith path available for fast rollback

### Red Flags
- Extracting the code without solving the data problem (new service still queries the monolith's database)
- No parallel running / validation phase (big-bang cutover is risky for financial calculations)
- Trying to extract all 8 tables' data at once rather than determining ownership boundaries

### Reference Answer
Strangler Fig for Pricing: Step 1 — Identify the strangling point: the monolith's `/api/price-quote` endpoint and the internal `calculatePrice()` method called from order processing. Place an HTTP interceptor (or feature flag in the monolith) that can route pricing calls to either system. Step 2 — Data decomposition: Pricing OWNS promotion rules and tier logic (extract these tables to the new service's database). It READS tax rates and product costs from other contexts — subscribe to domain events (CDC from monolith's tax/cost tables during transition). The ACL translates monolith's table format into Pricing's domain model. Step 3 — Dark launch: for 2-4 weeks, route 100% of pricing requests to BOTH systems. Compare results asynchronously — log discrepancies. Fix the new service until results match with 99.99% accuracy (the 0.01% are usually edge cases in stored procedures with implicit logic). Step 4 — Progressive cutover: 5% → 25% → 100% traffic to new service over 2 weeks, monitoring revenue-per-order for anomalies. Keep the monolith path active for 30 days as rollback insurance. Step 5 — Remove dead code: once stable, delete the 15 stored procedures and mark the monolith tables as owned by Pricing's database.

---

## Q4: A team is 6 months into a microservices migration. They've extracted 4 services but are experiencing "growing pains": distributed transactions failing across services, latency increasing (2x original), deployment frequency actually DECREASING because of cross-service testing dependencies, and the team is spending 40% of time on infrastructure. Diagnose the root causes using DDD and Newman's patterns, and propose corrective actions.

### Key Points (self-grade checklist)
- [ ] Distributed transaction failures = wrong boundaries. If services must frequently transact together, they may belong in the same bounded context (or need saga patterns)
- [ ] Increased latency = chatty communication. Services may be too granular (entity trap) or calling each other synchronously for data they should own locally
- [ ] Decreased deployment frequency = coupling not actually eliminated. Cross-service testing dependencies suggest shared data models or lock-step versioning (distributed monolith)
- [ ] 40% infrastructure time = premature decomposition without platform maturity (no service mesh, no standardized CI/CD, no observability)
- [ ] Corrective: re-evaluate boundaries using DDD (are these truly separate bounded contexts?); consider merging some services; invest in platform before extracting more
- [ ] Apply Newman's advice: "don't decompose further until you've stabilized what you have" — growing pains are a signal to pause, not to push through

### Red Flags
- Suggesting even more decomposition to fix the problems (will make them worse)
- Blaming the team's skill without examining the architectural boundaries
- Treating this as purely an infrastructure/tooling problem without questioning the domain boundaries

### Reference Answer
These are classic premature decomposition symptoms. Diagnosis: (1) Distributed transaction failures mean boundaries were drawn wrong — services that must transact together aren't truly independent bounded contexts. Use Event Storming to re-examine: if "Order" and "Payment" always change in lockstep, they might be one context, not two. (2) Latency increase means services are too chatty — probably the entity trap (one service per table, requiring multiple network calls for one business operation). Merge chatty services into coarser-grained ones that complete operations locally. (3) Deployment coupling means shared data models or shared libraries — the "independence" is an illusion. Check for shared database schemas or version-locked contracts. (4) Infrastructure burden means the platform wasn't ready — you need standardized deployment, observability, and contract testing BEFORE extracting more services. Corrective plan: STOP extracting new services. Re-merge the 2-3 services that transact together (this isn't failure — it's learning). Invest 3 months in platform (CI/CD, observability, contract testing). Only then resume extraction with corrected boundaries validated by DDD.

---

## Q5: You're modernizing a legacy banking system. The regulatory team insists on audit trails for every data change. The domain team wants event sourcing for the account management bounded context. Design how event sourcing, CQRS, and domain events work together in this context. Address: how aggregates emit events, how the audit trail is satisfied by the event store, how read models serve the customer-facing app, and how you'd handle event schema evolution over the system's 20-year lifespan.

### Key Points (self-grade checklist)
- [ ] Event sourcing: Account aggregate persists as a stream of events (AccountOpened, FundsDeposited, FundsWithdrawn, InterestApplied) — current state derived by replaying events
- [ ] Audit trail is FREE: the event store IS the audit trail — every state change is recorded with who, when, what, and why (no separate audit log needed)
- [ ] CQRS separation: commands go to the aggregate (which validates business rules and emits events); queries go to read models (projections built from event streams)
- [ ] Read models for customer app: denormalized views — account balance, transaction history, monthly statements — rebuilt from events on demand
- [ ] Domain events published to other bounded contexts: "FundsDeposited" consumed by Notifications (send alert), Compliance (AML check), Analytics
- [ ] Schema evolution over 20 years: event upcasting — when reading old events, transform them to current schema in-memory; never modify stored events; version each event schema

### Red Flags
- Storing events AND current state (event sourcing means events ARE the state — no separate "current balance" table)
- Not addressing event schema evolution (after 20 years, event formats will change many times)
- Publishing internal events directly to other contexts without an ACL (leaking aggregate internals)

### Reference Answer
Event sourcing for Account: the aggregate stores no "current state" table — only a stream of events. To get the balance, replay: AccountOpened(initial_deposit=1000) → FundsDeposited(500) → FundsWithdrawn(200) = balance 1300. Every event records who, when, and why — the audit trail is the event store itself, satisfying regulatory requirements without a separate audit system. The aggregate enforces invariants: before emitting FundsWithdrawn, it replays to get current balance and validates sufficient funds. CQRS: read models (customer balance view, transaction history, statements) are projections subscribed to the account event stream — denormalized for fast queries. When a customer checks their balance, they hit the read model (not the event store). Domain events published to other bounded contexts go through an ACL: internal events like "AccountBalanceRecalculated" stay internal; published events like "FundsDeposited" are explicitly designed contracts. Schema evolution: events are immutable — never change stored events. When the schema evolves (e.g., FundsDeposited v1 → v2 adds "channel" field), use upcasting: on read, a transformer converts v1 events to v2 format in memory (adding defaults). The event store keeps original bytes; the application layer handles version translation. This works for 20 years because you never need to migrate historical events.

---

## Q6: A company has 5 applications that all access a shared "Customer" table with 80 columns. You need to decompose this into proper bounded contexts. Using DDD subdomains, database decomposition patterns, and the ACL, design the extraction. Which columns belong to which context? How do you handle foreign keys from other tables? What's your transition strategy?

### Key Points (self-grade checklist)
- [ ] Map columns to subdomains: authentication (email, password_hash, MFA settings), profile (name, preferences, avatar), billing (payment methods, tax ID, credit limit), communication (notification preferences, opt-ins, contact history), loyalty (points, tier, rewards)
- [ ] Each subdomain becomes a bounded context owning its columns — the 80-column table becomes 5 focused tables in separate databases
- [ ] Foreign key problem: other tables reference customer_id — during transition, keep customer_id as the shared identifier but each context owns its own data
- [ ] Transition strategy: start with logical separation (views/schemas) → CDC to sync to new service databases → eventually remove direct DB access
- [ ] ACL between contexts: when Billing needs the customer name for an invoice, it calls the Profile context's API (or subscribes to ProfileUpdated events) — never queries the shared table directly
- [ ] Shared kernel for customer_id: all contexts agree on customer_id format (UUID) as the correlation key — this is the minimal shared contract

### Red Flags
- Keeping the 80-column table and just building services on top (the coupling remains in the database)
- Creating one "Customer" microservice that owns all 80 columns (same monolith with a network boundary)
- Breaking foreign keys without a data synchronization strategy (orphaned references)

### Reference Answer
The 80-column "Customer" table is a classic "God entity" hiding multiple bounded contexts. Domain analysis reveals at least 5 subdomains, each with distinct change rates and ownership: Identity (email, password, MFA — changes when user updates security), Profile (name, avatar, preferences — changes with user activity), Billing (payment methods, tax ID, credit limit — changes with financial events), Communication (notification settings, opt-ins — changes with preference updates), Loyalty (points, tier, history — changes with purchases). Decomposition plan: Phase 1 — create schemas within the same database, move columns into subdomain-specific tables, create a view that UNION's them back for legacy code compatibility. Phase 2 — for the first extracted context (say Billing, highest change frequency), create a new service with its own database; CDC from the legacy table populates it initially; new writes go to the new service; legacy reads redirected via the view. Phase 3 — repeat for each context. Foreign keys: other tables referencing customer_id continue to work because customer_id remains the universal correlation key. When other contexts need customer data, they call the owning service's API. ACL example: Invoice generation (in Billing context) needs customer name — subscribes to "ProfileUpdated" events and maintains a local name cache, translated through an ACL that maps Profile's rich model to Billing's simple "billing_name" concept.

---

## Q7: You're leading a modernization initiative and the PMO asks you to classify 12 applications for migration strategy. Three are legacy COBOL systems on mainframe, four are Java monoliths on WebSphere, three are .NET apps with moderate technical debt, and two are relatively modern Spring Boot apps. Apply the 7Rs framework, explaining which R applies to each and why — considering business value, technical feasibility, and risk.

### Key Points (self-grade checklist)
- [ ] COBOL/mainframe apps: Retain (if stable, low change rate, high risk to touch) or Replatform (if they need cloud economics but logic is sound) or Replace (if COTS/SaaS exists for the function)
- [ ] Java/WebSphere monoliths: Refactor (if business-critical with high change rate — extract to microservices) or Replatform (containerize WebSphere to modern runtime like Open Liberty/Quarkus if change rate is low)
- [ ] .NET with moderate debt: Refactor (if strategically important) or Replatform (.NET Framework → .NET 8, then containerize)
- [ ] Spring Boot modern apps: Relocate (lift-and-shift to cloud, minimal changes) or Replatform (containerize and add cloud-native patterns)
- [ ] Decision factors per app: business criticality, change frequency, technical complexity, team skills, cost of migration vs. cost of keeping
- [ ] Some may be Retired: if the business function is no longer needed, decommission rather than migrate

### Red Flags
- Applying the same R to all 12 applications (one-size-fits-all migration)
- Not considering "Retain" — sometimes the best migration is no migration
- Choosing "Refactor" for everything without considering cost/benefit (refactoring COBOL to microservices is usually wrong)

### Reference Answer
I'd assess each app against business value (how critical? how often does it change?) and migration feasibility (team skills, coupling, data dependencies). COBOL/mainframe: App 1 (stable payroll, changes annually) → Retain on mainframe, wrap with API gateway for integration. App 2 (batch processing with available SaaS alternative) → Replace with vendor solution. App 3 (core insurance logic, must modernize) → Replatform to a modern language via gradual strangler fig (highest risk, longest timeline). Java/WebSphere: Apps with high change frequency → Refactor (extract bounded contexts as Spring Boot services). Apps with low change frequency → Replatform (move from WebSphere to Open Liberty containers, same code, modern runtime). .NET apps: Strategic ones → Replatform to .NET 8 first (lower risk), then Refactor selectively. Non-strategic ones with available SaaS → Replace. Spring Boot apps: → Relocate to Kubernetes (they're already architected well, just need containerization and cloud infrastructure). The two I'd consider Retiring: check if any of the 12 serve overlapping functions — if two apps do the same thing, retire one and consolidate to the other.

---

## Q8: During a DDD Context Mapping exercise for a logistics company, you identify these relationships: Order Management ← (Customer-Supplier) → Route Planning, Route Planning ← (Conformist) → External Map API, Order Management ↔ (Shared Kernel) ↔ Billing, and a legacy Warehouse system with (Big Ball of Mud) → everything. Design the integration architecture, explaining where you'd place ACLs, what the Shared Kernel implies for team coordination, and how you'd gradually tame the Big Ball of Mud.

### Key Points (self-grade checklist)
- [ ] Customer-Supplier (Order → Route Planning): Order Management is upstream, defines the contract; Route Planning conforms to it. Route Planning gets priority when requesting contract changes (or lives with what it gets)
- [ ] Conformist (Route Planning → External Map API): Route Planning has no influence over the Map API — must conform to whatever format/behavior it provides. ACL here translates Map API's model into Route Planning's domain language
- [ ] Shared Kernel (Order Management ↔ Billing): shared code/model between teams — requires coordinated development. This is a coupling risk: consider evolving toward Customer-Supplier to reduce coordination cost
- [ ] Big Ball of Mud (Warehouse): protect other contexts from it with ACLs at EVERY integration point. Warehouse's chaotic model must NOT leak into clean contexts
- [ ] ACL placement: between Route Planning and Map API (translate external model), between every context and Warehouse (isolate the mess)
- [ ] Taming the Big Ball of Mud: apply Strangler Fig — identify bounded contexts within the warehouse system (receiving, storage, picking, dispatch), extract them one at a time behind ACLs

### Red Flags
- Not placing ACLs around the Big Ball of Mud (letting its chaos infect other contexts)
- Treating the Shared Kernel as permanent rather than a stepping stone to looser coupling
- Conformist relationship without an ACL (the external API's model leaks into your domain)

### Reference Answer
Integration architecture: Order Management is the upstream Customer-Supplier to Route Planning — it publishes "OrderReadyForRouting" domain events with a stable contract. Route Planning subscribes and translates into its internal "Delivery" concept. For the External Map API (Conformist): Route Planning has an ACL that translates the API's GeoJSON/proprietary format into its own "Route" and "Distance" domain objects — when the Map API changes versions, only the ACL changes. The Shared Kernel between Order Management and Billing (shared "OrderTotal" calculation) is a coordination risk — both teams must agree on changes. I'd propose evolving this to Customer-Supplier: Order Management publishes "OrderFinalized" events with totals; Billing calculates its own invoices from those events, owning its own computation. The Big Ball of Mud Warehouse: EVERY context that touches it gets an ACL. The ACL translates Warehouse's inconsistent data formats (sometimes XML, sometimes flat files, mixed naming) into clean domain objects. To tame it: Event Storming on warehouse operations reveals hidden bounded contexts (Receiving, Storage, Picking, Dispatch). Extract Picking first (highest business value, clearest boundary) via Strangler Fig — new Picking service behind an ACL, gradually routing requests away from the monolith.

---

## Q9: You're extracting a "Policy Management" bounded context from an insurance monolith using the Strangler Fig pattern. The monolith's database has a `policies` table with 50M rows and 12 foreign keys to other tables (agents, claims, customers, products, endorsements, etc.). Design the database decomposition strategy: what data does Policy Management own, what does it reference, how do you split without downtime, and how do you handle the 12 foreign keys?

### Key Points (self-grade checklist)
- [ ] Ownership analysis: Policy Management OWNS policies, endorsements, policy versions, and coverage details. It REFERENCES agents (owned by Agency context), customers (owned by Customer context), products (owned by Product Catalog context), claims (owned by Claims context)
- [ ] Foreign keys to owned tables: move these tables together (policies + endorsements + coverage → new Policy DB). The FK between them stays.
- [ ] Foreign keys to referenced tables: replace FKs with soft references (store agent_id, customer_id as plain columns without FK constraints in the new DB; validate via API calls or events)
- [ ] Zero-downtime split: use CDC (Debezium) to replicate policies table to new database in real-time → dual-write phase → cutover writes to new service → stop CDC
- [ ] Data synchronization for references: subscribe to "AgentUpdated," "CustomerUpdated" events and cache relevant data locally (agent name, customer name for display — not full entity)
- [ ] 50M rows migration: use change data capture for initial sync + ongoing changes; avoid big-bang ETL which would require downtime

### Red Flags
- Keeping all 12 foreign keys intact (means you can never separate the databases)
- Doing a big-bang data migration (50M rows = hours of downtime)
- New service querying the old monolith's database for referenced data (database-level integration = coupling)

### Reference Answer
Database decomposition for Policy Management with 50M rows: First, ownership analysis. Policies, endorsements, and coverage tables are OWNED — they move to the new service's database together (internal FKs preserved). The other 8 tables (agents, claims, customers, products, etc.) are REFERENCED — these stay in their respective contexts. Replacing foreign keys: in the new Policy DB, agent_id becomes a plain column (no FK constraint). The service validates agent existence via an API call during write operations or trusts the upstream (if agents publishes events, we know the ID is valid). Data sync for reads: Policy Management subscribes to "AgentProfileUpdated" events and caches agent_name locally (it only needs display data, not the full agent model) — this is the ACL in action. Migration mechanics: (1) Deploy CDC (Debezium) from monolith's policies table → new Policy DB (initial snapshot + streaming changes). (2) Deploy new Policy service reading from new DB (read-only phase). (3) Enable writes on new service (dual-write: monolith still writes too, CDC keeps them in sync as safety net). (4) Cut over writes to new service exclusively (monolith writes to policies table via API call to new service or stops writing). (5) Remove CDC, decommission old tables. Total: zero downtime, reversible at every step.

---

## Q10: An Event Storming session for a food delivery platform reveals these domain events: OrderPlaced, RestaurantAccepted, RestaurantRejected, DriverAssigned, DriverAtRestaurant, FoodPickedUp, DriverAtCustomer, OrderDelivered, PaymentProcessed, RefundIssued, CustomerRated, and RestaurantRated. Design the aggregate boundaries, identify the saga that coordinates the happy path, define compensating actions for failures at each step, and explain which events become published domain events vs. which stay internal.

### Key Points (self-grade checklist)
- [ ] Aggregates: Order (owns order lifecycle state), Restaurant (owns acceptance/preparation), Delivery (owns driver assignment and tracking), Payment (owns financial transactions), Rating (owns customer/restaurant ratings)
- [ ] Saga happy path: OrderPlaced → RestaurantAccepted → DriverAssigned → FoodPickedUp → OrderDelivered → PaymentProcessed
- [ ] Compensating actions: DriverAssigned but restaurant rejects later → unassign driver, notify customer, refund. PaymentProcessed but delivery fails → issue refund. Restaurant accepts but no driver available → cancel order, notify restaurant, refund customer
- [ ] Published domain events (cross-context): OrderPlaced (to Restaurant, to Matching), OrderDelivered (to Payment, to Rating), RefundIssued (to Notifications)
- [ ] Internal events (stay within aggregate): DriverAtRestaurant, FoodPickedUp (internal to Delivery aggregate — operational, not business-meaningful to other contexts)
- [ ] Aggregate design: Order aggregate is the saga coordinator — it knows the current state and what compensation to apply on failure

### Red Flags
- Making one giant aggregate for the whole order lifecycle (violates aggregate design principles — too large, too many invariants)
- Not distinguishing published vs. internal events (publishing everything couples all contexts)
- Missing compensating transactions (what happens when step 4 fails after steps 1-3 succeeded?)

### Reference Answer
Aggregate boundaries from the events: Order Aggregate (OrderPlaced, lifecycle state — acts as saga state machine), Restaurant Aggregate (RestaurantAccepted/Rejected, preparation state), Delivery Aggregate (DriverAssigned, location tracking, pickup/dropoff), Payment Aggregate (PaymentProcessed, RefundIssued), Rating Aggregate (CustomerRated, RestaurantRated). Saga coordination (orchestrator in the Order context): OrderPlaced → request restaurant acceptance (2-min timeout) → request driver assignment (5-min timeout) → monitor pickup → monitor delivery → trigger payment → enable rating. Compensation at each failure: Restaurant rejects → notify customer, suggest alternatives or cancel + refund. No driver available within timeout → cancel + notify restaurant + refund. Driver cancels after pickup → reassign driver (retry) or escalate to operations. Payment fails after delivery → retry 3x, then flag for manual resolution (can't un-deliver food). Published events: OrderPlaced (Restaurant, Matching consume), OrderDelivered (Payment, Rating, Analytics consume), RefundIssued (Notifications, Finance consume). Internal events: DriverAtRestaurant, FoodPickedUp — these are Delivery aggregate internals used for tracking UI but not consumed by other bounded contexts.

---

## Q11: Your company has decided to modernize a legacy system using the "Replatform" strategy (one of the 7Rs). Halfway through, the team realizes the business logic embedded in stored procedures is too complex to simply rehost — it needs refactoring. Design the pivot strategy: how you transition from Replatform to Refactor mid-flight, what you salvage from the Replatform work already done, and how DDD helps you scope the refactoring.

### Key Points (self-grade checklist)
- [ ] Recognize the pivot is common — 7Rs are not permanent commitments, they're starting strategies that evolve with learning
- [ ] Salvage from Replatform work: infrastructure (CI/CD pipelines, monitoring, containerization) is reusable; data migration scripts are reusable; only the "just move the code" part is abandoned
- [ ] Use DDD to scope the refactoring: not everything needs refactoring — identify which bounded contexts have the complex stored procedure logic (those get Refactored) vs. which have clean logic (those can still be Replatformed)
- [ ] Hybrid approach: Replatform the simple contexts (save time/money), Refactor the complex contexts (stored procedure logic gets redesigned into proper domain models)
- [ ] Apply Strangler Fig for the refactored parts: keep the replatformed version running, extract and replace the complex bounded contexts incrementally
- [ ] Communicate to stakeholders: "We learned that X% of the system can be Replatformed as planned (delivered on schedule). Y% needs deeper work (additional time/budget for these bounded contexts specifically)."

### Red Flags
- Scrapping all Replatform work and starting over (wasteful — infrastructure work is reusable)
- Refactoring everything because some parts need it (scope creep — DDD helps identify what's truly complex)
- Not communicating the pivot to stakeholders (they expect Replatform timeline and budget)

### Reference Answer
Mid-flight pivot is normal — the 7Rs are discovery-driven strategies. I'd use DDD to scope the change: conduct a lightweight Event Storming or domain walkthrough specifically on the complex stored procedures. This reveals which bounded contexts have genuinely complex logic (e.g., premium calculation with 200 rules) vs. which are just CRUD in stored procedure form (e.g., customer lookup). The CRUD-in-stored-proc contexts continue as Replatform — port the SQL to application code 1:1 on the new platform (the infrastructure work done so far directly applies). The complex logic contexts pivot to Refactor — redesign using proper DDD aggregates and domain services, eliminating the stored procedure architecture entirely. Execution: the replatformed contexts ship first (quick wins, demonstrate progress), buying time and credibility for the more expensive refactoring work. Salvage from Phase 1: all infrastructure (Kubernetes setup, CI/CD, monitoring), data migration tooling (schema migration scripts, CDC pipelines), and the replatformed simple contexts. For stakeholders: "We originally estimated 12 months for full Replatform. 60% of the system is on track for Replatform (shipped in 8 months). 40% has complex logic requiring deeper modernization (additional 6 months, but delivers significantly better maintainability and testability)."

---

## Q12: A team wants to use event sourcing and CQRS for their entire system (all 8 bounded contexts). As the architect, push back with a nuanced position: where does event sourcing add value, where is it overkill, and how do you combine event-sourced and traditionally-persisted contexts? Address aggregate design, event publishing, and read models across this hybrid.

### Key Points (self-grade checklist)
- [ ] Event sourcing value: contexts with complex business rules, audit requirements, temporal queries ("what was the state on March 5?"), or event-driven downstream consumers
- [ ] Event sourcing overkill: simple CRUD contexts (user preferences, reference data), contexts with heavy read loads and simple writes, contexts where "current state" is all that matters
- [ ] Hybrid design: some contexts use event sourcing (orders, accounts, policies), others use traditional state-based persistence (user profiles, product catalog)
- [ ] Cross-context integration: ALL contexts (event-sourced or not) publish domain events — the internal persistence mechanism doesn't affect external integration
- [ ] Traditional contexts use outbox pattern to publish events reliably; event-sourced contexts publish events naturally (they already persist events)
- [ ] Read models can span both types: a projection subscribes to events from both event-sourced and traditionally-persisted contexts to build a unified view

### Red Flags
- Applying event sourcing uniformly to all contexts (over-engineering simple CRUD operations)
- Claiming event sourcing is never appropriate (missing its genuine benefits for complex domains)
- Not explaining how hybrid contexts communicate (assuming they can't work together)

### Reference Answer
Event sourcing for all 8 contexts is over-engineering. I'd apply it selectively based on domain complexity. Strong candidates: Order Management (complex state machine, needs audit trail, temporal queries like "what was the order status at 3pm?"), Financial Accounts (regulatory audit requirements, event history IS the ledger), Insurance Policies (versioning, endorsements, state reconstruction). Poor candidates: User Preferences (simple key-value, no audit need, current state is all that matters), Product Catalog (CRUD with full-text search, event history adds no business value), Notifications (fire-and-forget, no state to reconstruct). Hybrid architecture: event-sourced contexts persist events internally and naturally publish domain events. Traditional contexts persist state in relational tables and use the outbox pattern to reliably publish events. Downstream, consumers don't care whether the source is event-sourced or not — they subscribe to the same event bus. Read models can aggregate from both: a "Customer Dashboard" projection subscribes to events from the event-sourced Order context AND the traditional Loyalty context, building a unified view. The internal implementation is encapsulated within each bounded context's boundary.

---

## Q13: You're modernizing a telecom billing system. The legacy system processes 10M CDRs (Call Detail Records) per day through a batch job that runs nightly, calculates bills, and posts to the general ledger. The business wants real-time billing visibility. Design the modernization using a combination of strangler fig, event sourcing for the billing aggregate, CDC from the legacy system, and a CQRS read model for the customer portal. How do these patterns interact during the transition period?

### Key Points (self-grade checklist)
- [ ] CDC from legacy: capture CDRs as they arrive in the legacy system (not waiting for the batch) — stream them to the new billing system in near-real-time
- [ ] Strangler fig: the nightly batch continues running (safety net) while the new system processes CDRs in real-time in parallel; compare results
- [ ] Event-sourced billing aggregate: each CDR becomes a "UsageRecorded" event; billing aggregate calculates running total incrementally rather than batch
- [ ] CQRS read model: a real-time "CurrentBill" projection subscribes to billing events, providing instant bill visibility to the customer portal
- [ ] Transition coexistence: legacy batch produces the "official" bill (source of truth) while new system produces the "real-time estimate." Once reconciled, flip source of truth
- [ ] Reconciliation: compare nightly batch total with event-sourced aggregate's total — discrepancies reveal business rules the new system hasn't captured

### Red Flags
- Turning off the batch job before validating the new system matches it exactly
- Not handling the reconciliation period (both systems running but potentially showing different totals)
- Using CDC without considering that legacy CDR format may be very different from the new domain model (need ACL)

### Reference Answer
Modernization architecture: Phase 1 — CDC (Debezium) captures CDR inserts from the legacy database as they arrive (not waiting for the nightly batch). An ACL transforms the legacy CDR format (fixed-width mainframe records with telecom-specific codes) into clean "UsageRecorded" domain events. Phase 2 — Event-sourced Billing aggregate consumes these events: for each customer, maintains a running total by replaying events (UsageRecorded, DiscountApplied, TaxCalculated). This replaces the nightly batch calculation with continuous, incremental processing. Phase 3 — CQRS read model: a "CurrentBill" projection subscribes to billing events and maintains a denormalized, instantly-queryable view per customer. The customer portal reads from this projection — real-time bill visibility achieved. Transition coexistence: the legacy batch continues running nightly for 3-6 months. Every morning, reconciliation compares batch-produced totals vs. event-sourced totals. Discrepancies reveal undocumented business rules (promotional credits, rounding logic, tax overrides) that get added to the new system. Strangler fig cutover: once reconciliation shows <0.01% discrepancy for 30 consecutive days, the event-sourced system becomes the source of truth, and the batch is decommissioned.

---

## Q14: Two teams are working on the same legacy modernization. Team A owns "Customer Onboarding" and Team B owns "Risk Assessment." They've discovered their bounded contexts share a "CustomerApplication" concept — Team A sees it as a registration workflow, Team B sees it as a risk profile to evaluate. Using DDD context mapping, aggregate design, and domain events, design the integration that lets both teams work independently while keeping data consistent.

### Key Points (self-grade checklist)
- [ ] Two bounded contexts with different models of the same real-world concept — this is EXPECTED in DDD, not a problem to eliminate
- [ ] Team A's model: CustomerApplication = {personal_info, documents_submitted, workflow_state (draft/submitted/approved/rejected)}
- [ ] Team B's model: RiskAssessment = {applicant_profile, credit_signals, risk_score, decision (approve/deny/review)}
- [ ] Context mapping relationship: Customer-Supplier — Team A is upstream (creates applications), Team B is downstream (evaluates them)
- [ ] Integration via domain events: Team A publishes "ApplicationSubmitted" (contains personal info + document references). Team B's ACL translates this into its "ApplicantProfile" and triggers risk scoring
- [ ] Team B publishes "RiskDecisionMade" event back → Team A's ACL translates into application workflow state update (approved/rejected)
- [ ] Each team deploys independently — no shared database, no shared code, events are the contract

### Red Flags
- Creating a shared "CustomerApplication" service that both teams must co-develop
- Direct database access between contexts (Team B querying Team A's tables)
- Synchronous API calls that create temporal coupling (Team A blocked waiting for Team B's risk score)

### Reference Answer
This is a textbook Customer-Supplier relationship. Team A (Onboarding) is upstream — it publishes "ApplicationSubmitted" domain events containing the data Team B needs (personal info, document references, declared income). Team B (Risk Assessment) has an ACL that translates this event into its own "ApplicantProfile" aggregate — it extracts credit-relevant fields, ignores onboarding-specific data (workflow state, document submission timestamps), and enriches with external data (credit bureau scores). Team B runs its risk assessment asynchronously and publishes "RiskDecisionMade" (risk_score, decision, reasoning). Team A's ACL receives this and updates its CustomerApplication aggregate's state (moves from "under_review" to "approved" or "rejected"). Key design decisions: (1) Async events, not sync API calls — Team A doesn't block waiting for risk scores (some take minutes). (2) Each aggregate validates independently — Team B doesn't trust Team A's data blindly (re-validates required fields). (3) Eventual consistency — there's a window where the application is "submitted" but not yet "assessed." The customer sees "under review" during this window. (4) Schema versioning — the event contract is versioned; changes require agreement between teams (the contract IS the dependency boundary).

---

## Q15: You're the modernization architect for a large retail bank with 200+ legacy applications. You need to present a 3-year modernization roadmap to the board. Design the approach using ALL the Week 3 concepts: how you'd assess the portfolio (7Rs), identify domain boundaries (DDD), prioritize extraction order (Newman), choose migration patterns (Strangler Fig, ACL), handle data (database decomposition), and manage organizational change (Conway's Law, team topology). What are the top 3 risks that could derail the entire program?

### Key Points (self-grade checklist)
- [ ] Portfolio assessment (7Rs): categorize 200+ apps into Retain (stable/low-value), Retire (duplicate/unused), Replace (commodity functions with SaaS), Replatform (sound logic, outdated platform), Refactor (strategic, complex, high change rate). Expect: 30% Retain, 20% Retire, 15% Replace, 20% Replatform, 15% Refactor
- [ ] Domain boundaries (DDD): Event Storming at the strategic level — identify the bank's core subdomains (lending, payments, accounts), supporting subdomains (compliance, reporting), and generic subdomains (auth, notifications). Focus Refactor effort on core subdomains
- [ ] Extraction priority (Newman): start with bounded contexts that have highest business value AND lowest data coupling. Quick wins build momentum and prove the approach
- [ ] Migration patterns: Strangler Fig for each extraction, ACLs at every legacy boundary, database decomposition following each service extraction (not before)
- [ ] Conway's Law: restructure teams around bounded contexts BEFORE or DURING extraction — a separate "microservices team" building services for another team's domain will fail
- [ ] Top 3 risks: (1) Data coupling — shared databases with cross-context joins that can't be untangled without business logic changes. (2) Organizational resistance — teams not restructuring around new boundaries, creating Conway's Law violations. (3) Underfunding platform engineering — services without proper CI/CD, observability, and contract testing infrastructure become operational nightmares

### Red Flags
- Presenting a plan to refactor all 200 apps (should be ~15% refactored, rest handled with simpler Rs)
- No mention of Conway's Law / team structure (technical decomposition without organizational alignment fails)
- Linear sequential plan rather than parallel streams with independent bounded contexts

### Reference Answer
Three-year roadmap for 200+ banking applications: Year 1 — Discovery and Quick Wins. Quarter 1-2: Portfolio assessment using 7Rs (expect ~60 apps Retired/Replaced immediately — savings fund the program). Strategic DDD workshops identify 8-10 core bounded contexts across lending, payments, accounts, cards. Quarter 3-4: Extract 2 bounded contexts with highest value/lowest coupling (perhaps Notifications — generic subdomain, clean boundary — and one core context selected for its independence). Establish platform engineering team (CI/CD, observability, service mesh). Year 2 — Systematic Extraction. Restructure teams around bounded contexts (Conway's Law alignment). Execute Strangler Fig extractions in parallel — 3-4 bounded contexts per half (each with its own ACL isolating it from legacy). Database decomposition follows each extraction (CDC-based sync during transition, eventual full separation). Replatform the 20% straightforward apps to modern runtimes (containerized). Year 3 — Core Domains and Optimization. Refactor the most complex core subdomains (lending, risk). These are event-sourced where audit/compliance requires it. Decommission legacy systems as functionality is fully strangled. Top 3 program-killing risks: (1) Data coupling (the shared mainframe DB with 2000 cross-schema joins — the single most common modernization program failure). Mitigation: CDC and event-based sync from Day 1, accept eventual consistency. (2) Organizational inertia (teams stay structured around technology layers, not domains). Mitigation: executive sponsorship for team restructuring aligned with bounded contexts. (3) Platform starvation (extracting services without investment in deployment, monitoring, and testing infrastructure). Mitigation: platform team funded in Year 1 before any extraction begins; extraction is gated on platform readiness.

---
