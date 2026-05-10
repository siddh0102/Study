# Test — API Gateway

> Source: microservices.io/patterns/apigateway.html
> Questions: 9 scenario-based

---

## Q1: Your mobile app currently makes 8 separate API calls to render a product page. On a 4G connection, this takes 3-4 seconds. A team member suggests adding an API gateway with composition. Walk through how you'd design this and what concerns you'd address.

### Key Points (self-grade checklist)
- [ ] Gateway composes responses: mobile makes 1 call, gateway fans out to the 8 services in parallel, aggregates, and returns
- [ ] Reduces mobile round trips from 8 to 1 — massive latency improvement on high-latency cellular networks
- [ ] Fan-out must be parallel where services are independent (not sequential)
- [ ] Handle partial failure: if Reviews service is slow, return the product page without reviews rather than blocking
- [ ] Add per-service timeouts and circuit breakers at the gateway level

### Red Flags
- Making the gateway calls sequential (negates the latency benefit)
- Not handling partial failure — one slow service blocks the entire response

### Reference Answer
I'd design a gateway endpoint (e.g., `GET /api/mobile/product/{id}`) that fans out to Product, Pricing, Inventory, Reviews, Recommendations, Seller, Images, and Related Products services in parallel. The gateway waits for responses with per-service timeouts (e.g., 200ms for fast services, 500ms for Reviews/Recommendations). If a non-critical service times out, the gateway returns a partial response (product page without reviews is better than a 4-second wait or an error). Critical services (Product, Pricing) get circuit breakers — if they're failing, return a 503 immediately rather than trying. The response payload is shaped exactly for mobile needs (minimal fields, optimized images URLs, no unnecessary data). This reduces the mobile interaction from 8 sequential round-trips (~3-4s on 4G) to 1 round-trip + parallel backend calls (~300ms total).

---

## Q2: During a code review, you notice that the API gateway contains logic like "if customer tier is GOLD, apply 15% discount to the price." Is this appropriate gateway behavior? Why or why not, and what's the risk?

### Key Points (self-grade checklist)
- [ ] This is business logic — it does NOT belong in the gateway
- [ ] The gateway should route, compose, authenticate, and apply cross-cutting concerns — never make business decisions
- [ ] This recreates the SOA ESB anti-pattern: the gateway becomes an unmaintainable accumulation of business rules
- [ ] If you remove the gateway, the system's behavior changes — violating the transparency principle
- [ ] Move this logic to the Pricing Service where it belongs — the gateway should pass through the price it receives

### Red Flags
- Accepting business logic in the gateway as "convenient"
- Not recognizing the ESB anti-pattern parallel

### Reference Answer
Absolutely not — this is business logic and it must live in the Pricing Service, not the gateway. The gateway is infrastructure: routing, composition, auth, rate limiting. The moment you put discount logic in the gateway, you've recreated the SOA ESB anti-pattern — the "smart pipe" that accumulates business rules until it becomes an unmaintainable monolith of routing decisions, transformations, and business logic. The test is simple: if you remove the gateway, should system behavior change? For routing and auth, no — those are cross-cutting. For discount calculation, YES — which means it's business logic in the wrong place. Move the discount logic to the Pricing Service. The gateway passes the customer ID (from the auth token) to Pricing, and Pricing returns the correctly-discounted price. The gateway just assembles and returns whatever Pricing gives it.

---

## Q3: Your API gateway is handling 50,000 requests per second and has become the single point of failure for all client traffic. How do you make it highly available without it becoming a bottleneck?

### Key Points (self-grade checklist)
- [ ] Horizontal scaling: run multiple gateway instances behind a load balancer (NLB/ALB or DNS round-robin)
- [ ] Stateless design: no session state in the gateway — any instance can handle any request
- [ ] Regional deployment: gateway instances in each region for latency and fault isolation
- [ ] Health checking and auto-scaling: automatically add/remove instances based on traffic
- [ ] The load balancer in front of the gateway is now the SPOF — use managed LB (AWS ALB) or DNS-level redundancy

### Red Flags
- Running a single gateway instance at 50K RPS without redundancy
- Storing session state in the gateway (prevents horizontal scaling)

### Reference Answer
At 50K RPS, the gateway must be horizontally scaled and stateless. My design: (1) Run N gateway instances (auto-scaling group) behind a managed load balancer (AWS ALB or NLB). Stateless design means any instance handles any request — no session affinity needed. (2) Auto-scale based on CPU/connections: if instances hit 70% CPU, add more. (3) Deploy per-region for both latency and blast radius containment — a gateway failure in us-east-1 doesn't affect eu-west-1. (4) The load balancer itself is the remaining SPOF — use a managed solution (AWS ALB runs across AZs automatically) or DNS-level failover (Route 53 health checks). (5) Implement circuit breakers per downstream so a single failing backend doesn't exhaust gateway thread pools and cascade to all other routes. At 50K RPS, the gateway tier is critical infrastructure — treat it with the same rigor as your database (multi-AZ, health checks, capacity testing, runbook for scaling events).

---

## Q4: Your company is exposing a public API for partners. Currently, the internal microservices evolve rapidly with frequent breaking changes. How does an API gateway help you provide a stable partner contract while allowing internal evolution?

### Key Points (self-grade checklist)
- [ ] The gateway acts as a stable facade: partners see a versioned, documented API that rarely changes
- [ ] Internally, services can split, merge, rename, or change their APIs freely — the gateway translates
- [ ] Version bridging: the gateway maps partner API v1 requests to the current internal service format
- [ ] Protocol translation: partners use REST/JSON; internal services might use gRPC or different schemas
- [ ] Contract testing: the gateway's outward contract is tested independently of internal service evolution

### Red Flags
- Exposing internal service APIs directly to partners (coupling partners to internal evolution)
- Not versioning the external API

### Reference Answer
The gateway provides a stable abstraction layer between volatile internal services and partners who need a predictable contract. Design: (1) Define a versioned partner API (`/v1/orders`, `/v2/orders`) with formal OpenAPI documentation. Partners code against this stable contract. (2) The gateway translates partner requests to whatever internal format the current services expect — if the Order Service split into OrderCreation and OrderFulfillment services last month, the gateway routes appropriately without partners knowing. (3) When internal services add fields or change formats, the gateway bridges: it maps the old partner v1 format to the new internal format, maintaining backward compatibility. (4) Partners get rate limiting, authentication (API keys), usage quotas, and audit logging — all at the gateway layer. Internal services don't need to implement these for partners specifically. This decouples partner release cycles (quarterly contract reviews) from internal deployment cadence (multiple times daily).

---

## Q5: You're evaluating whether to use a single API gateway or switch to Backends for Frontends (BFFs). Your system has a web app, a mobile app, and a partner integration. Each has increasingly different needs. What signals tell you it's time to switch?

### Key Points (self-grade checklist)
- [ ] Signal 1: Gateway code is full of `if (client == mobile)` branches — client-specific logic is accumulating
- [ ] Signal 2: Gateway team is a deployment bottleneck — every client team's changes require gateway coordination
- [ ] Signal 3: Mobile team wants minimal payloads; web wants rich data; partner wants stable versioned API — fundamentally different shapes
- [ ] Signal 4: Client teams release at different cadences but are blocked by the shared gateway's release cycle
- [ ] The trigger is organizational friction, not just technical complexity

### Red Flags
- Switching to BFFs with only one client type (unnecessary complexity)
- Not recognizing that the trigger is organizational (team bottleneck) as much as technical

### Reference Answer
The signals for switching to BFFs are: (1) Conditional explosion — the single gateway is riddled with per-client conditionals (different payload shapes for mobile vs web, different auth flows for partners). Each change risks breaking other clients. (2) Team bottleneck — the mobile team wants to ship a new endpoint, but the gateway team has a 2-week backlog; both web and partner teams are also waiting. (3) Divergent requirements — mobile needs minimal JSON (bandwidth), web needs SSR-compatible data structures, partners need a stable versioned contract. Serving all three through one gateway means each compromises. (4) Different release cadences — mobile releases weekly, partner API quarterly, web continuously; the shared gateway forces the slowest cadence. When these signals accumulate, split into BFFs: mobile team owns Mobile BFF, web team owns Web BFF, partner team owns Partner BFF. Each evolves independently. A thin edge gateway in front handles universal concerns (TLS, WAF, DDoS).

---

## Q6: Your API gateway performs response composition from three downstream services. During a load test, you discover that one slow service (Reviews, p99 = 2 seconds) causes the entire composed response to take 2 seconds, even though the other two services respond in 50ms. How do you fix this?

### Key Points (self-grade checklist)
- [ ] The gateway is waiting for ALL services before responding — one slow service gates the entire response
- [ ] Fix 1: Set a per-service timeout lower than the SLA (e.g., 500ms for Reviews); return partial response without reviews if timeout fires
- [ ] Fix 2: Make Reviews non-blocking — return the main response immediately, load reviews asynchronously (lazy load, client-side fetch)
- [ ] Fix 3: Circuit breaker on Reviews — if consistently slow, stop calling it entirely and return a "reviews unavailable" placeholder
- [ ] Distinguish critical vs optional data: Product and Pricing are required; Reviews are optional/degradable

### Red Flags
- Blocking the entire response on the slowest service without degradation
- Setting the composed response timeout to accommodate the slowest service (defeats the purpose of composition)

### Reference Answer
The gateway must categorize downstream calls as critical (Product, Pricing — response is meaningless without them) and optional (Reviews — nice to have but not required). My fix: (1) Set an aggressive timeout on Reviews (500ms, not 2 seconds). If Reviews doesn't respond in 500ms, return the composed response without reviews — include a `"reviews": null` or `"reviews_status": "unavailable"` field. (2) Add a circuit breaker: if Reviews exceeds timeout more than 50% of the time in a 30-second window, stop calling it entirely (open circuit) and return immediately without it. (3) Client-side: the mobile app renders the product page from the gateway response, then optionally makes a separate async call for reviews. This way, the user sees the page in 100ms (from the fast services) and reviews trickle in later — far better than a 2-second blank screen.

---

## Q7: A security audit reveals that three different microservices each implement their own JWT validation logic, with slightly different configurations (different key rotation schedules, different claim validations). How would you centralize this at the gateway level?

### Key Points (self-grade checklist)
- [ ] Move JWT validation to the gateway — validate once at the edge, pass trusted identity headers to backend services
- [ ] Backend services trust the gateway (internal network, mTLS) and read identity from headers — no JWT parsing needed
- [ ] Single point for key rotation, algorithm configuration, and claim validation logic
- [ ] The gateway extracts claims (user_id, roles, scopes) and passes them as trusted headers (X-User-ID, X-Roles)
- [ ] Backend services still do fine-grained authorization (domain-specific permissions) but trust the authentication from the gateway

### Red Flags
- Having every service independently validate JWTs (duplication, configuration drift, inconsistent security)
- Removing all authorization from backend services (gateway does coarse auth; services do fine-grained)

### Reference Answer
Centralize authentication at the gateway: the gateway validates the JWT once (signature, expiry, issuer, audience), extracts claims, and passes trusted identity headers (X-User-ID, X-User-Roles, X-Tenant-ID) to backend services. Backend services trust these headers because they're on the internal network (enforced by network policy — external traffic cannot reach backends directly). This eliminates: configuration drift (one place for key rotation), inconsistent validation (one implementation), and duplicated work (validate once, not per-service). Backend services still do authorization — the gateway can enforce coarse policies ("must be authenticated to reach this route") but domain-specific permissions ("can this user access this specific policy?") remain in the owning service. Single key rotation schedule at the gateway ensures all validation uses current keys without coordinating deployments across services.

---

## Q8: Your team is debating between AWS API Gateway (managed) and Kong (self-hosted) for a new platform. What factors drive this decision, and under what circumstances would each be the better choice?

### Key Points (self-grade checklist)
- [ ] AWS API Gateway: zero ops, auto-scaling, native Lambda/IAM integration, but vendor lock-in and less customization
- [ ] Kong: full control, plugin ecosystem, multi-cloud/on-prem capable, but you operate and scale it yourself
- [ ] Key factors: operational team size, multi-cloud requirement, customization needs, existing AWS investment
- [ ] AWS API Gateway wins when: small team, serverless architecture, all-in on AWS, standard API patterns
- [ ] Kong wins when: multi-cloud/hybrid, need custom plugins, want to avoid vendor lock-in, have a platform team to operate it

### Red Flags
- Choosing without considering the team's operational capacity
- Not acknowledging the vendor lock-in trade-off of managed services

### Reference Answer
The decision hinges on three factors: (1) Operational capacity — AWS API Gateway is zero-ops (no servers, auto-scales, patches itself); Kong requires a team to deploy, monitor, upgrade, and scale it. A 5-person startup should choose AWS; a 50-person platform team can operate Kong. (2) Multi-cloud/portability — if you must avoid AWS lock-in or run in multiple clouds, Kong (or Envoy/Traefik) is portable; AWS API Gateway is AWS-only. (3) Customization — Kong's Lua plugin ecosystem allows deep custom logic (custom auth protocols, specialized transformations); AWS API Gateway has more limited extensibility (Lambda authorizers help but add latency). My recommendation: if you're all-in on AWS with a small team and serverless architecture, use AWS API Gateway for the operational simplicity. If you're multi-cloud, need deep customization, or have a dedicated platform engineering team, Kong gives you more control and portability.

---

## Q9: After adopting an API gateway, you notice that the gateway team has become a bottleneck — every feature from every client team requires a gateway change. Deployments are coordinated across 6 teams. What went wrong and how do you fix it?

### Key Points (self-grade checklist)
- [ ] The gateway has absorbed too much logic — likely client-specific composition and transformation that should live closer to the client teams
- [ ] Fix 1: Move to BFF pattern — each client team owns their own gateway layer
- [ ] Fix 2: If keeping a single gateway, make routing declarative/self-service (service teams register their own routes via config/GitOps)
- [ ] Fix 3: Push composition logic to client-side (GraphQL, or client-side API calls) for simple aggregations
- [ ] The root cause is organizational: the gateway became a shared service without clear ownership boundaries

### Red Flags
- Accepting the bottleneck as inevitable without restructuring ownership
- Not recognizing this as a Conway's Law problem (architecture doesn't match team structure)

### Reference Answer
What went wrong: the gateway accumulated client-specific logic that should live with the client teams. Every client change (new field, different aggregation, altered error format) requires a gateway change, creating a coordination bottleneck. This is a Conway's Law problem — the architecture forces cross-team coordination where it shouldn't exist. Fixes: (1) If client needs are diverging: adopt BFFs. Each client team owns their gateway layer and deploys independently. The shared gateway becomes a thin edge layer (TLS, WAF, auth) with minimal change frequency. (2) If keeping a single gateway: make it self-service — teams define their routes and compositions via configuration files (GitOps-style, pull request to add a route). The gateway team maintains the platform but doesn't manually implement every route. (3) Consider GraphQL as the gateway protocol — clients self-serve their data needs without gateway changes. The core principle: the team closest to the requirement should own the code that fulfills it.

---
