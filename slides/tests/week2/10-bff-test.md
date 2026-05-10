# Test — Backends for Frontends (BFF)

> Source: microservices.io/patterns/apigateway.html + Sam Newman's BFF article
> Questions: 8 scenario-based

---

## Q1: Your insurance platform has an agent portal (dense desktop UI), a customer mobile app (simple, bandwidth-constrained), and a reinsurer partner API (strict contract, quarterly releases). Currently all share one API gateway. The mobile team is frustrated that every change requires coordinating with the agent team. Design the BFF architecture and explain the ownership model.

### Key Points (self-grade checklist)
- [ ] Three BFFs: Agent BFF (owned by agent portal team), Customer BFF (owned by mobile team), Partner BFF (owned by API/partner team)
- [ ] Each BFF is shaped exactly for its client: agent BFF returns dense data, customer BFF returns minimal payloads, partner BFF follows strict OpenAPI contract
- [ ] Ownership is the key: the team building the client owns the BFF — aligns incentives and removes cross-team coordination
- [ ] Each BFF deploys independently — mobile team can ship weekly without waiting for partner API's quarterly cycle
- [ ] Core business logic remains in the backend services — BFFs only do per-client adaptation

### Red Flags
- Keeping a single shared gateway with per-client conditional logic
- Putting business logic in the BFFs instead of keeping it in the services

### Reference Answer
I'd split into three BFFs aligned with client ownership: (1) Agent BFF — owned by the agent portal team. Returns full policy details, document workflows, and complex editing capabilities. Deployed on their CI/CD cadence. (2) Customer BFF — owned by the mobile team. Returns trimmed JSON (summary data, claim status, payment due dates), handles push notifications, optimizes for cellular bandwidth. Deploys weekly without agent team coordination. (3) Partner BFF — owned by the API/integrations team. Exposes a strict OpenAPI contract, versioned slowly (quarterly), with formal change notification. The key is ownership: each team controls their own BFF and can iterate on their API shape as fast as they iterate on their UI. Backend services (Policy, Billing, Claims) remain shared and contain all business logic. A thin edge gateway in front of all BFFs handles TLS and WAF.

---

## Q2: After implementing BFFs, you notice that all three BFFs contain nearly identical code for: JWT validation, error formatting, retry logic, and circuit breaking. This duplication is causing bugs when one team fixes an issue but the others don't. How do you address this?

### Key Points (self-grade checklist)
- [ ] Extract common cross-cutting logic into a shared library — but be careful not to create a "distributed monolith"
- [ ] Alternative: use a sidecar for cross-cutting concerns (mTLS, retries, circuit breaking) — language-agnostic, independently deployable
- [ ] The shared library must have clear ownership, versioning, and explicit upgrade paths
- [ ] Do NOT force all BFFs to use the same version simultaneously — allow independent upgrades
- [ ] Some duplication is acceptable to preserve independence — perfect DRY across BFFs defeats the purpose of BFFs

### Red Flags
- Letting cross-cutting duplication persist without any standardization strategy
- Creating a "shared BFF library" so large it effectively couples all BFFs into one deployment unit

### Reference Answer
This is the classic BFF tension: independence vs duplication. I'd address it in layers: (1) For infrastructure concerns (mTLS, retries, circuit breaking, observability): use a sidecar proxy (Envoy/Linkerd). These are identical across all BFFs, change infrequently, and are language-agnostic — perfect sidecar territory. Upgrade the sidecar independently without touching any BFF code. (2) For application-level concerns (JWT validation, error formatting): create a small shared library with clear ownership (platform team), semantic versioning, and a changelog. BFF teams upgrade on their own schedule — never forced to take the latest version simultaneously. (3) Accept that some duplication is the cost of independence. If the shared library becomes a coupling point (all BFFs must upgrade simultaneously), it's too large. The goal is "standardized where safety-critical, independent where client-specific."

---

## Q3: A new BFF developer puts a "calculate insurance premium" function directly in the Customer BFF because "it's faster than calling the Pricing Service." Why is this wrong, and where do you draw the line between BFF logic and service logic?

### Key Points (self-grade checklist)
- [ ] Business logic (premium calculation) belongs in the Pricing Service — it's the same for all clients
- [ ] If this logic is in the BFF, other BFFs must duplicate it (and will diverge, producing different prices for the same policy)
- [ ] Rule: if logic is the same for all clients, it lives in a service. If it's only useful for one client's UX, it lives in the BFF.
- [ ] BFF responsibilities: payload shaping, client-specific formatting, composition, caching for that client's access patterns
- [ ] Service responsibilities: business rules, domain logic, persistence, validation

### Red Flags
- Accepting business logic in BFFs for "performance" reasons
- Not having a clear principle for what belongs in a BFF vs a service

### Reference Answer
This is a boundary violation. The BFF is a translation/adaptation layer — it shapes data for a specific client but never makes business decisions. Premium calculation is core business logic that must produce identical results regardless of which client requests it. If it lives in the Customer BFF: (1) the Agent BFF must implement it too (duplication); (2) if they diverge (bug in one version), different clients show different prices for the same policy — a compliance violation in insurance. The rule: "if it's the same for all clients, it lives in a service." BFF-appropriate logic: "format the premium as a compact mobile card widget" (presentation), "cache the last 3 viewed quotes for offline access" (client-specific optimization), "batch 5 pricing lookups into one round-trip" (client-specific composition). Never: "calculate whether the premium is $X or $Y" (domain logic).

---

## Q4: Your Partner BFF serves 50 reinsurer integrations with different data needs. Some partners want XML, some want JSON; some need real-time webhooks, others poll daily. The Partner BFF is becoming complex. Should you split it further?

### Key Points (self-grade checklist)
- [ ] Evaluate whether the partner needs are genuinely different enough to warrant multiple BFFs
- [ ] If the core data model is the same and only format/delivery differs: keep one BFF with configurable outputs (content negotiation, webhook vs poll settings per partner)
- [ ] If partners need fundamentally different data shapes or business workflows: consider tiered BFFs (real-time partners vs batch partners)
- [ ] At 50 integrations, a configuration-driven approach (partner profile defining format, fields, delivery) is more maintainable than 50 BFFs
- [ ] The BFF-per-client pattern was designed for 2-4 fundamentally different client types, not dozens of similar partners

### Red Flags
- Creating a separate BFF for each partner (unmanageable at 50)
- Not distinguishing between "different format" (configuration) and "different data model" (new BFF)

### Reference Answer
At 50 partners, you don't want 50 BFFs — that's unmanageable. Evaluate the axis of variation: if partners differ primarily in format (JSON vs XML), delivery mechanism (webhook vs poll), and field selection (subset of the same data), this is configuration, not architecture. Build one Partner BFF with a partner profile system: each partner's profile specifies their preferred format, delivery method, field whitelist, and version. The BFF renders each partner's response from a common data model based on their profile. However, if some partners need fundamentally different data (real-time streaming of claims events vs monthly batch summaries), split into two BFFs: "Partner-Realtime BFF" and "Partner-Batch BFF" — genuinely different client types with different architectural patterns. The principle: BFFs separate along lines of architectural difference, not individual customer preference.

---

## Q5: You're joining a company that has 6 BFFs but only 3 client types (web, mobile, partner). The web team has 3 BFFs: one for the marketing site, one for the customer portal, and one for the admin dashboard. Is this over-engineered?

### Key Points (self-grade checklist)
- [ ] Evaluate whether the 3 web BFFs serve genuinely different purposes or could be consolidated
- [ ] Marketing site (public, cacheable, SEO) vs Customer portal (authenticated, personalized) vs Admin (internal, full-access) — these ARE different enough
- [ ] The BFF boundary should align with: team ownership, security boundary, and deployment cadence
- [ ] If one web team maintains all three, the operational overhead may outweigh the benefit — consolidate
- [ ] If separate teams own each (marketing team, product team, ops team), keeping them separate aligns with Conway's Law

### Red Flags
- Reflexively calling it over-engineered without evaluating the actual requirements and team structure
- Not considering security boundaries (public vs authenticated vs admin) as a valid reason for separation

### Reference Answer
Not necessarily over-engineered — it depends on the team structure and requirements. These three "web" clients have genuinely different characteristics: (1) Marketing site: public, heavily cached, SEO-critical, served by CDN, rarely changes. (2) Customer portal: authenticated, personalized, real-time data, deploys frequently. (3) Admin dashboard: internal only, full data access, different auth model (RBAC), possibly different security network zone. If separate teams own each (marketing, product, internal tools), three BFFs align with Conway's Law and each team deploys independently. If ONE web team owns all three, consolidation into one BFF with route-based separation (public vs authenticated vs admin routes) reduces operational overhead while maintaining logical separation. The question to ask: "are these maintained by different teams with different release cadences?" If yes, separate BFFs are justified. If one team is maintaining three deployments for convenience, consolidate.

---

## Q6: During a performance review of your BFF architecture, you discover that the Mobile BFF calls the Policy Service, which calls the Customer Service internally. But the Mobile BFF also calls the Customer Service directly for a different view. The Mobile BFF is now coupled to two services that are coupled to each other. Is this a problem?

### Key Points (self-grade checklist)
- [ ] The BFF is making two calls where the data might overlap or be inconsistent (Policy Service's view of customer vs direct Customer Service call)
- [ ] If Policy Service and Customer Service are eventually consistent, the BFF might assemble contradictory data from the two sources
- [ ] Evaluate: can the BFF get everything it needs from one service call? (reduce coupling)
- [ ] Consider: should the BFF call only the Policy Service (which orchestrates the customer data it needs)?
- [ ] Deeper issue: if the BFF understands the internal topology of services, it's coupled to backend structure changes

### Red Flags
- Not seeing any problem with the BFF being aware of internal service dependencies
- Not considering data consistency when assembling responses from multiple services that share data

### Reference Answer
This is a coupling problem with consistency implications. The Mobile BFF assembles a response from Policy Service (which internally calls Customer Service) AND directly from Customer Service. Two risks: (1) Consistency — the customer data from the direct call might differ from what Policy Service sees (eventual consistency lag). The mobile app could display contradictory information. (2) Coupling — the BFF knows about the internal structure (Policy depends on Customer). If Customer Service is restructured, both the Policy Service AND the BFF need updating. Fix: determine what customer data the mobile app actually needs. If it's customer data in the context of a policy, get it through the Policy Service (single source of truth for that view). If it's standalone customer data (profile editing), call Customer Service directly. Avoid getting the same data from two paths — pick one authoritative source per use case and stick to it.

---

## Q7: Your team is implementing a BFF for a new React Native mobile app. The backend services already exist and expose REST APIs. The BFF team wants to make it "future-proof" by implementing GraphQL at the BFF layer. Evaluate this choice.

### Key Points (self-grade checklist)
- [ ] GraphQL at the BFF level lets the mobile app request exactly the fields it needs — no over/under-fetching
- [ ] This is particularly valuable for mobile: reduces payload size (bandwidth), reduces round trips (nested queries in one call)
- [ ] Risk: GraphQL adds complexity (schema management, query optimization, N+1 problem with resolvers)
- [ ] If only one client (mobile) uses the BFF, GraphQL's flexibility is overkill — a REST endpoint shaped for the app's exact needs is simpler
- [ ] GraphQL is most valuable when multiple views need different subsets of the same data — but a BFF already customizes per-client

### Red Flags
- Choosing GraphQL purely for "future-proofing" without a concrete current need for its flexibility
- Not acknowledging GraphQL's operational complexity (performance, caching, authorization per field)

### Reference Answer
GraphQL at the BFF layer is interesting but potentially redundant. A BFF already exists to serve ONE client's exact data needs — you shape the REST responses to exactly what the mobile app requires. GraphQL's power is letting MANY different consumers self-serve different data shapes from one endpoint. If only the React Native app uses this BFF, a well-designed REST API gives you the same payload efficiency with less complexity. Where GraphQL at the BFF makes sense: if the mobile app has many different screens with varied data needs and the team wants to avoid creating dozens of specific endpoints — GraphQL lets the app compose its own queries. The trade-off: you gain flexibility for the mobile team (they can change data needs without BFF deploys) but add operational complexity (query cost analysis, depth limiting, authorization per field, caching challenges). I'd recommend starting with REST and switching to GraphQL only if the endpoint proliferation becomes a pain point.

---

## Q8: Your organization is migrating from a monolith to microservices. During the transition, some features are still in the monolith and some are in new services. How do BFFs help manage this transition, and what's the routing strategy?

### Key Points (self-grade checklist)
- [ ] The BFF acts as a facade that hides the monolith-vs-microservice boundary from the client
- [ ] Routing strategy: the BFF routes some requests to the monolith and others to new microservices based on which features have been extracted
- [ ] As features migrate from monolith to microservices, only the BFF routing changes — the client is unaware
- [ ] The BFF can translate between the monolith's API format and the new services' API format
- [ ] This is essentially the strangler fig pattern at the API layer — gradually redirecting traffic

### Red Flags
- Exposing both the monolith API and new service APIs directly to clients (forces clients to know the migration state)
- Not recognizing this as a strangler-fig application at the BFF layer

### Reference Answer
BFFs are ideal for managing the monolith-to-microservices transition because they hide the backend's evolutionary state from clients. The mobile app calls the Mobile BFF; the BFF internally routes: (1) Customer profile → new Customer Service (already extracted), (2) Policy details → still in the monolith's /api/policies endpoint, (3) Claims → new Claims Service. As features are extracted from the monolith, the BFF's routing changes — redirect from monolith endpoint to new service. The client never knows which backend served the response. The BFF also handles format translation: the monolith might return XML or a legacy JSON structure; the new services return modern formats. The BFF normalizes everything into the client's expected shape. This is strangler-fig at the API layer: gradually divert traffic from monolith to microservices, feature by feature, with zero client changes. When the monolith serves no more traffic, it's retired.

---
