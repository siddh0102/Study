# Test — Caching Challenges & Strategies

> Source: AWS Builders' Library — *Caching challenges and strategies*
> Questions: 10 scenario-based

---

## Q1: Your Redis cache has a 99% hit ratio. A junior engineer says "great, the origin database only handles 1% of traffic." Explain why this is actually a dangerous situation and what your capacity planning should account for.

### Key Points (self-grade checklist)
- [ ] 99% hit ratio means the origin is sized for 1% of traffic — if the cache fails, origin receives 100x its designed load
- [ ] The cache is "load-bearing" — it's not an optimization, it's a critical dependency disguised as an optimization
- [ ] Modal behavior: the system operates in two completely different modes (cached vs uncached) with radically different resource needs
- [ ] Capacity plan for cache failure: either size the origin for 100% traffic (expensive) or implement soft-TTL + degradation
- [ ] Test periodically: disable the cache in a test environment under load to verify the origin can survive

### Red Flags
- Treating a high hit ratio as purely positive without recognizing the origin-sizing implication
- Not identifying the cache as load-bearing infrastructure

### Reference Answer
A 99% hit ratio means the origin database is sized to handle only 1% of total traffic. If the cache fails (node crash, eviction storm, deployment cold-start), the origin instantly receives 100x its designed load and collapses. The cache isn't an "optimization" anymore — it's load-bearing infrastructure as critical as the database itself. This is the most dangerous caching anti-pattern: modal behavior. Your system operates in two fundamentally different modes, and you've only provisioned for one. Capacity planning must address: (1) Can the origin survive a cache-miss storm? If not, treat the cache with the same HA rigor as the database (multi-AZ Redis, automated failover). (2) Implement soft-TTL so stale data is served during origin stress rather than triggering a thundering herd. (3) Run periodic "cache-disabled" load tests — if the system collapses, you know the cache is load-bearing and plan accordingly.

---

## Q2: During a deployment, all 50 service instances restart simultaneously. Each starts with an empty local cache. In the first 30 seconds, the origin database receives 50x its normal read load and response times spike to 10 seconds. Diagnose and fix.

### Key Points (self-grade checklist)
- [ ] This is a cold-start thundering herd: all instances miss simultaneously for every key, each independently hitting the origin
- [ ] 50 instances × same popular keys = 50 redundant origin queries for the same data
- [ ] Fix 1: Rolling deployments — restart instances one at a time so only 1 cold cache exists at any moment
- [ ] Fix 2: Cache warming — pre-populate the cache from a snapshot before routing traffic to new instances
- [ ] Fix 3: Request coalescing — only one instance fetches a given key; others wait for the result (single-flight pattern)

### Red Flags
- Deploying all instances simultaneously without considering cache cold-start impact
- Not implementing request coalescing for popular keys

### Reference Answer
This is a deployment-induced thundering herd. All 50 instances start with empty caches simultaneously, so every request for every popular key generates 50 parallel origin queries (one per instance). The origin, sized for ~5% miss rate under normal operation, receives 100% of traffic with 50x redundancy. Fixes: (1) Rolling deployments — restart instances one by one (or in small batches). At any moment, most instances have warm caches and absorb traffic while cold instances warm up gradually. (2) Cache warming on startup — before marking the instance "ready," populate its cache with the top-N hottest keys from a pre-computed list or from the shared Redis cache. (3) Request coalescing (single-flight): when multiple goroutines/threads within an instance need the same key simultaneously, only one fetches from origin; others wait for the result. (4) Use an external shared cache (Redis) as the primary layer — individual instance restarts don't affect it.

---

## Q3: Your team uses TTL-based cache invalidation with a 5-minute TTL. A customer complaint reveals that after updating their billing address, the old address appears on invoices for up to 5 minutes. The billing team says this has audit/compliance implications. How do you solve this without removing the cache?

### Key Points (self-grade checklist)
- [ ] Pure TTL-based caching creates a staleness window equal to the TTL — 5 minutes of serving old data after writes
- [ ] For billing/compliance: 5 minutes of stale address on official invoices may violate regulatory requirements
- [ ] Solution 1: Write-through cache — update the cache synchronously when the address changes (cache always fresh)
- [ ] Solution 2: Explicit invalidation — on address update, immediately delete/update the cache entry
- [ ] Solution 3: Read-your-writes routing — after an address update, route that user's reads to the source for a short window

### Red Flags
- Accepting 5-minute staleness for compliance-sensitive data
- Removing the cache entirely (overkill — targeted invalidation solves the problem)

### Reference Answer
TTL-based invalidation is inappropriate for data with compliance implications. A 5-minute window where invoices show the wrong address could violate billing regulations (incorrect address on financial documents). Solutions without removing the cache: (1) Explicit invalidation: when the address service updates an address, it also issues a cache invalidation (DELETE the key or publish an invalidation event). The next read will miss and fetch fresh data. (2) Write-through: the address update writes to BOTH the database and the cache atomically (or in the same operation). The cache is always current. (3) Event-driven invalidation: the address service publishes an "AddressUpdated" event; a consumer invalidates the relevant cache entries. Latency is milliseconds, not 5 minutes. For the specific audit concern: pair any solution with "read-your-writes" routing — immediately after an update, that user's reads bypass the cache and go to source. This guarantees the user who just changed their address sees the change immediately, while other users see it within milliseconds (event-driven invalidation latency).

---

## Q4: A popular API endpoint serves 10,000 requests per second. A hot cache key expires, and suddenly 10,000 concurrent requests all discover the miss and query the database simultaneously. Explain the thundering herd problem and how request coalescing (single-flight) prevents it.

### Key Points (self-grade checklist)
- [ ] Thundering herd: a hot key expires → all concurrent readers miss → all independently query the origin → origin overloaded
- [ ] With 10,000 RPS and a popular key: the moment it expires, potentially 10,000 simultaneous origin queries for the SAME data
- [ ] Request coalescing: the first request to discover the miss fetches from origin; all subsequent requests for the same key wait for that fetch to complete and share the result
- [ ] Only 1 origin query instead of 10,000 — the result is cached and all waiters get the fresh value
- [ ] Implementation: use a "singleflight" library (Go) or in-process lock per cache key

### Red Flags
- Not knowing what request coalescing is or how it prevents thundering herds
- Suggesting "just increase origin capacity" without addressing the amplification mechanism

### Reference Answer
When a hot key expires with 10,000 concurrent readers: all 10,000 requests simultaneously discover the cache miss. Without coalescing, all 10,000 independently query the database for the same data — 10,000 identical queries producing 10,000 identical results. This is pure waste that can overwhelm the origin. Request coalescing (single-flight) solves this: (1) The first request to discover the miss acquires a per-key lock and initiates the origin fetch. (2) All subsequent requests for the same key (arriving while the fetch is in-flight) are queued — they wait rather than launching their own fetch. (3) When the fetch completes: the result is cached AND delivered to all waiting requests. 1 origin query serves 10,000 responses. Implementation: a concurrent map of in-flight requests keyed by cache key. Before fetching, check if a fetch is already in-flight for that key. If yes, subscribe to the result. If no, initiate the fetch and register it. Go's `singleflight` package, Nginx's proxy_cache_lock, and Redis' "get-or-compute" patterns all implement this.

---

## Q5: Your architecture has three cache layers: browser cache, CDN, and application-level Redis cache. A developer asks "what's the invalidation strategy when data changes?" Walk through the challenges of multi-layer cache invalidation.

### Key Points (self-grade checklist)
- [ ] Each layer has different invalidation capabilities: browser (Cache-Control headers, can't actively purge), CDN (API purge but has propagation delay), Redis (immediate invalidation possible)
- [ ] Invalidation must cascade: when data changes, all layers must be invalidated (or their TTLs must be short enough)
- [ ] The further from the origin, the harder to invalidate: browser caches are beyond your control after serving
- [ ] Strategy: short TTLs at outer layers (browser: 60s, CDN: 5min), explicit invalidation at inner layers (Redis: event-driven)
- [ ] Version URLs (asset.v2.js) for truly immutable content at browser/CDN layers — no invalidation needed

### Red Flags
- Not recognizing that browser caches cannot be actively invalidated (once served, it's the client's problem)
- Having the same long TTL at all layers (ensures extended staleness after updates)

### Reference Answer
Multi-layer invalidation is progressively harder as you move further from the origin: (1) Redis (closest): explicit invalidation on write — publish an "invalidate key X" event when data changes. Millisecond freshness. (2) CDN: API-based purge (CloudFront InvalidateCache, Cloudflare Purge) — takes 5-30 seconds to propagate globally. Use short TTLs (1-5 minutes) + purge-on-write for critical data. (3) Browser (furthest): you CANNOT actively invalidate. Once a response is cached with `Cache-Control: max-age=3600`, the browser uses it for an hour regardless of server-side changes. Mitigation: use short max-age (60s) or `stale-while-revalidate` for content that changes. For static assets, use versioned URLs (hash in filename) — each version is immutable, new versions get new URLs. Strategy: gradient TTLs — shortest at the outer layers (browser 60s, CDN 2min), longest at inner layers (Redis minutes-hours). Inner layers get event-driven invalidation. Outer layers rely on short TTLs. Critical updates: purge CDN + wait for browser TTL to expire naturally.

---

## Q6: Your team is evaluating whether to use an inline cache (like DAX for DynamoDB) or a side cache (Redis managed by application code). What are the architectural trade-offs and when would you choose each?

### Key Points (self-grade checklist)
- [ ] Inline (read-through/write-through): transparent to application — looks like a faster database. Cache is in the request path.
- [ ] Side cache: application explicitly checks cache, handles misses, populates cache — more code but more control
- [ ] Inline pro: zero application code for caching logic; con: hard dependency — if cache is slow, everything is slow
- [ ] Side cache pro: application can handle cache outages gracefully (skip cache, query origin directly); con: more code, risk of cache-origin inconsistency
- [ ] Choose inline when: simple access patterns, team wants no cache management code. Choose side when: complex invalidation, need to handle cache outages, want control over what's cached

### Red Flags
- Not understanding the operational dependency difference between inline and side caches
- Choosing inline without recognizing it becomes a hard dependency in the request path

### Reference Answer
The key trade-off is control vs simplicity. Inline (DAX): the cache is transparent — your application thinks it's talking to DynamoDB; DAX intercepts reads and serves from cache. Zero application caching code. But: DAX is now in the critical path of every read. If DAX has a latency spike or becomes unavailable, every read is affected — you can't "skip the cache" because the application doesn't know it exists. Side cache (Redis): the application explicitly calls Redis first, handles misses by querying the origin, and populates the cache. More code, but: you can handle Redis being down (skip it, go directly to origin), you control exactly what's cached and how long, and you can implement complex invalidation logic. Choose inline when: access patterns are simple (key-value lookups), the team wants simplicity, and you're comfortable with the cache as a hard dependency. Choose side cache when: you need to survive cache outages, have complex caching logic (different TTLs per entity type, conditional caching), or want explicit control over cache warming and invalidation.

---

## Q7: A new feature adds a "recently viewed products" list per user. A developer proposes caching it in Redis with a 24-hour TTL. You suspect this is an unnecessary cache. What questions do you ask to validate whether this cache is needed?

### Key Points (self-grade checklist)
- [ ] Question 1: "How slow is the source query without caching?" — if it's 2ms from the database, caching adds risk without meaningful benefit
- [ ] Question 2: "What's the expected read frequency?" — if users check this list once per session, caching for 24h is wasteful
- [ ] Question 3: "What's the consistency requirement?" — users expect to see an item immediately after viewing it (cache would delay this)
- [ ] Question 4: "Can the origin handle the load?" — if the database handles full traffic comfortably, the cache is unnecessary overhead
- [ ] The article's principle: "An unnecessary cache is net-negative" — it adds operational risk without proportional benefit

### Red Flags
- Adding caches by reflex without measuring whether the uncached path is actually problematic
- Not asking "what's the cost of getting this wrong?" (staleness, consistency issues)

### Reference Answer
I'd challenge with these questions: (1) "How slow is the query without caching?" — a "recently viewed products" list for a single user is likely a simple indexed query (SELECT ... WHERE user_id = ? ORDER BY viewed_at DESC LIMIT 10). If that's 3ms, caching saves negligible time while adding staleness risk. (2) "What's the read frequency?" — if users see this once per session (every 10 minutes), the cache-hit-to-cache-write ratio is 1:1 at best — pointless. (3) "What's the consistency requirement?" — users expect to see a product IMMEDIATELY after viewing it. A cached list with even 5-second staleness means "I just viewed this but it's not in my recently viewed" — confusing UX. (4) "Can the DB handle full load?" — if yes, the cache adds complexity (invalidation on every view event) without meaningful benefit. My recommendation: skip the cache. Serve directly from the database with a proper index. Add caching only if load testing proves the database can't handle the traffic.

---

## Q8: Your service caches user session data in Redis. After a code deploy that changes the session object schema (adds a new field), users start experiencing 500 errors because the application tries to deserialize old cached sessions with the new schema. How do you prevent this?

### Key Points (self-grade checklist)
- [ ] This is the cache schema evolution problem — cached values outlive the code version that wrote them
- [ ] Fix 1: Version the cache key — `session:v2:user123` vs `session:v1:user123`. Old entries naturally expire, new code writes new keys.
- [ ] Fix 2: Defensive deserialization — handle missing/extra fields gracefully (defaults for new fields, ignore unknown fields)
- [ ] Fix 3: Bulk invalidation on deploy — flush all session keys during deployment (accept brief thundering herd)
- [ ] Prevention: always design serialization to be forward-compatible — new fields have defaults, removed fields are ignored

### Red Flags
- Not considering that cached data survives across code deployments
- Deploying schema changes without a cache migration strategy

### Reference Answer
Cached data outlives the code that wrote it — after a deploy, the new code reads objects serialized by the old code (missing the new field) or vice versa. Prevention strategies: (1) Defensive deserialization: design your session object to tolerate missing fields (new fields get sensible defaults when absent) and ignore unknown fields (old cached sessions with removed fields don't crash). This is the most robust approach — it handles rolling deployments naturally. (2) Versioned cache keys: change the key format on schema changes (e.g., `session:v3:{id}`). New code reads/writes v3 keys; old v2 entries expire naturally. Brief downside: cold cache for all users on deploy. (3) Cache flush on deploy: explicitly invalidate all session keys during deployment. Simple but causes a thundering herd to the session store (manageable if the store is sized for it). My recommendation: always use defensive deserialization (handles the common case silently) + versioned keys for breaking schema changes that can't be handled with defaults.

---

## Q9: During a mainframe modernization, you add a Redis cache in front of mainframe CICS calls to reduce MIPS costs. The cache has a 5-minute TTL. A mainframe batch job runs nightly and updates millions of records. The next morning, users see stale data for up to 5 minutes after the batch completes. How do you handle this?

### Key Points (self-grade checklist)
- [ ] The batch job updates records directly in the mainframe DB — the cache doesn't know about these changes
- [ ] With a 5-minute TTL, users serve data from before the batch for up to 5 minutes after it completes
- [ ] Fix 1: CDC from the mainframe — stream batch changes to a consumer that invalidates corresponding cache entries
- [ ] Fix 2: Batch completion event — when the batch finishes, broadcast a "bulk invalidation" event that flushes affected cache ranges
- [ ] Fix 3: Reduce TTL during known batch windows (1 minute instead of 5) to limit staleness exposure

### Red Flags
- Not accounting for batch jobs as a source of data changes that bypass the cache invalidation path
- Accepting 5-minute staleness for data that may have regulatory/financial implications

### Reference Answer
The cache was designed for online transaction patterns but batch jobs introduce a different update path that bypasses cache invalidation entirely. The batch modifies millions of records directly in the mainframe DB; the cache doesn't know these changes occurred. Fixes: (1) CDC-based invalidation: set up Change Data Capture on the mainframe DB. When the batch updates records, CDC captures the changes and a consumer invalidates the corresponding Redis keys. Near-real-time staleness (seconds) instead of TTL-bound (minutes). (2) Batch completion webhook: when the nightly batch finishes, it triggers a cache invalidation job that flushes all keys modified by the batch (requires the batch to report which records it changed). (3) Pragmatic: reduce TTL to 30-60 seconds during the known batch window (11 PM to 2 AM), accepting higher mainframe load during off-peak. Then return to 5-minute TTL for the day. Long-term: (1) is the best solution — CDC provides automatic, near-real-time cache coherence for ALL write paths (online + batch).

---

## Q10: A team proposes using negative caching (caching "not found" responses) to protect against a denial-of-service attack where bots request millions of non-existent product IDs. What are the benefits and what precautions do you need?

### Key Points (self-grade checklist)
- [ ] Without negative caching: every request for a non-existent ID bypasses the cache entirely and hits the database (cache can't help)
- [ ] Attack pattern: bots generate random IDs that never exist in cache — 100% miss rate, full DB load regardless of cache
- [ ] Negative caching: store "not found" in cache with short TTL (e.g., 60 seconds). Subsequent requests for the same non-existent ID are served from cache.
- [ ] Precaution 1: short TTL for negative entries (60-120s) so that newly-created products become visible quickly
- [ ] Precaution 2: limit cache space for negative entries (don't let millions of bot-generated keys exhaust cache memory)
- [ ] Precaution 3: combine with rate limiting — negative caching handles the cache bypass, rate limiting handles the volume

### Red Flags
- Not knowing that non-existent keys bypass the cache entirely (100% origin hit rate for misses)
- Using long TTLs for negative cache entries (delays visibility of newly-created resources)

### Reference Answer
Without negative caching, an attacker generating millions of random product IDs achieves a 100% cache miss rate by design — every request hits the database because the cache only stores things that exist. Negative caching breaks this attack: when the database returns "not found," cache that result (with a short TTL). Subsequent requests for the same fake ID get "not found" from cache without touching the database. Precautions: (1) Short TTL (60 seconds) — if a product IS created with that ID later, it becomes visible within a minute. (2) Bounded cache space for negative entries — allocate a fixed eviction pool (e.g., 100K entries max with LRU eviction) so bot-generated keys don't crowd out legitimate cached data. (3) Distinct TTL policy — negative entries expire much faster than positive entries (60s vs 5min). (4) Combine with rate limiting at the API layer — negative caching prevents DB overload, but rate limiting prevents cache-memory exhaustion from the sheer volume of unique attack keys. Both defenses together provide layered protection.

---
