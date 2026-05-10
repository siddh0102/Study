# Test — Timeouts, Retries, Backoff & Jitter

> Source: AWS Builders' Library — *Timeouts, retries, and backoff with jitter*
> Questions: 10 scenario-based

---

## Q1: During a Black Friday traffic spike, your API gateway starts returning 503 errors. Investigation reveals that a downstream payment service is experiencing elevated latency (p99 went from 200ms to 5 seconds), and the gateway's thread pool is exhausted because all threads are waiting for payment responses. What's the root cause and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Missing or too-long timeout on the payment service call — threads hang for 5+ seconds instead of failing fast
- [ ] Without a timeout, each slow request holds a thread; 200 concurrent slow requests = pool exhausted = all requests fail
- [ ] Fix: set a timeout slightly above the payment service's normal p99.9 (e.g., 300-500ms, not 5 seconds)
- [ ] When timeout fires: return a degraded response or 503 for that specific request — don't hold the thread
- [ ] Add a circuit breaker: if payment is consistently slow, stop calling it temporarily to protect the gateway

### Red Flags
- Not identifying missing/long timeouts as the root cause of thread pool exhaustion
- Suggesting "increase the thread pool" as the fix (treats the symptom, not the cause)

### Reference Answer
The root cause is a missing or too-generous timeout on the payment service call. With the payment service at 5-second p99, each request holds a gateway thread for 5 seconds. At 200 concurrent payment requests, all threads are consumed waiting — even requests for non-payment endpoints fail with 503 because no threads are available. Fix: (1) Set a timeout at ~300ms (slightly above the payment service's NORMAL p99.9 of 200ms). Requests exceeding this are abandoned immediately, freeing the thread. (2) Add a circuit breaker: if >50% of payment calls timeout in a 30-second window, open the circuit and fail-fast for 60 seconds. (3) Consider bulkheading: allocate a separate thread pool for payment calls so their exhaustion doesn't affect other routes. Increasing the thread pool is NOT the answer — it just delays the exhaustion from 200 concurrent requests to 400, without fixing the fundamental resource leak.

---

## Q2: Your service retries failed requests to a database. During a database outage, your monitoring shows that the database received 10x its normal request rate. Explain how retries amplified the problem and what controls you'd put in place.

### Key Points (self-grade checklist)
- [ ] Each failed request is retried N times, multiplying the load on an already-failing database
- [ ] With 3 retries: normal 1000 RPS becomes 4000 RPS (original + 3 retries per failure) during outage
- [ ] Retry amplification across service layers compounds: if 3 layers each retry 3x, the bottom layer sees 27x load
- [ ] Controls: retry at ONE layer only (outermost), use exponential backoff with jitter, cap total retries with token bucket
- [ ] The database can't recover because the retry storm prevents it from processing the backlog

### Red Flags
- Not recognizing that retries INCREASE load on a failing system
- Implementing retries at every layer of the stack

### Reference Answer
Retries are "selfish" — they increase load on a system precisely when it's least able to handle it. With 3 retries per failed request and 1000 RPS, the database receives 4000 RPS during outage (every request fails and retries 3 times). This prevents recovery — the database can't process its queue because new retries keep arriving faster than it can drain. Controls: (1) Retry at the OUTERMOST layer only — inner services should fail fast and propagate the error up. (2) Exponential backoff with full jitter: `random(0, base * 2^attempt)` — spreads retries across time instead of synchronized waves. (3) Token bucket: cap total retry volume (e.g., 500 tokens, refill at 10/sec). When empty, stop retrying entirely — the system is failing too broadly for retries to help. (4) Circuit breaker: after N consecutive failures, stop trying for a cooldown period. The principle: retries should be a gentle recovery mechanism, not a load amplifier.

---

## Q3: A team deploys a new timeout of 50ms on their database calls (their p50 is 40ms). After deployment, they see a 5% error rate on previously-healthy requests. They also notice that retries are now generating 15% more database load. What went wrong?

### Key Points (self-grade checklist)
- [ ] Timeout set too close to p50 — anything above median latency times out (all p75+ requests fail)
- [ ] Should target p99.9 + buffer, not p50 — a 50ms timeout when p50=40ms means ~half the distribution is close to the boundary
- [ ] The 5% false-timeout rate generates 5% retries, which add 5% more load, which makes MORE requests slow, which causes MORE timeouts (positive feedback loop)
- [ ] Correct timeout should be based on p99.9 (probably ~100-150ms in this case) + safety factor
- [ ] Monitor false-timeout rate — target < 0.1% intra-region

### Red Flags
- Setting timeouts based on median latency rather than tail latency
- Not understanding the feedback loop between aggressive timeouts and retry-generated load

### Reference Answer
They set the timeout too aggressively — 50ms is barely above the p50 of 40ms, meaning a significant portion of the normal latency distribution exceeds the timeout. Any request hitting p75 or above (~50ms+) times out unnecessarily. These false timeouts trigger retries, which add load, which increases latency, which causes more timeouts — a positive feedback loop. The fix: set timeout at p99.9 + buffer. If p50 is 40ms, p99 is probably 100ms, and p99.9 is maybe 150ms. A timeout of 200ms would be appropriate — only truly stuck requests timeout. The false-timeout rate should be <0.1% (1 in 1000 calls). After fixing: monitor the false-timeout rate as a key metric. If it rises above 0.1% during normal operation, the timeout is too aggressive or the downstream's tail latency has degraded.

---

## Q4: Your fleet of 500 worker instances all run a cache-refresh job "every 5 minutes." At the top of every 5-minute interval, your Redis cache receives 500 simultaneous requests. How do you desynchronize these without losing the "runs every 5 minutes" guarantee?

### Key Points (self-grade checklist)
- [ ] This is the synchronized cron / thundering herd problem — all workers fire at the same instant
- [ ] Fix: add a stable random offset per worker within the 5-minute interval (jitter the schedule)
- [ ] Use a hash of the worker ID to compute a deterministic offset (e.g., hash(worker_id) % 300 seconds)
- [ ] Each worker still runs every 5 minutes but starts at a different point in the interval
- [ ] The load on Redis becomes uniform across the 5-minute window instead of a spike at :00

### Red Flags
- Accepting synchronized periodic load as "normal" for scheduled tasks
- Not understanding that scheduled jobs with the same interval create periodic thundering herds

### Reference Answer
500 workers firing simultaneously every 5 minutes is a thundering herd by cron. The fix: assign each worker a stable random offset within the 5-minute (300-second) interval. Compute it deterministically: `offset_seconds = hash(worker_id) % 300`. Worker A runs at :00 + 47s, Worker B at :00 + 212s, Worker C at :00 + 3s — all still running every 5 minutes but staggered. Redis now receives a uniform ~1.7 requests/second instead of 500 simultaneous requests. The offset must be stable (same worker always fires at the same offset) for operational predictability — you can look at a worker and know when its next refresh is. This is the same principle as full jitter for retries applied to scheduled tasks: spread load uniformly across time. The "every 5 minutes" guarantee is maintained for each individual worker; only the global synchronization is broken.

---

## Q5: Your service makes calls to a mainframe backend that processes CICS transactions. The mainframe has unpredictable latency (p50 = 80ms, p99 = 500ms, p99.9 = 3 seconds) and transactions are NOT idempotent (they update VSAM files and send MQ messages). How do you configure timeouts and retries for this integration?

### Key Points (self-grade checklist)
- [ ] Conservative timeout: set at 3-5 seconds (above p99.9) because the mainframe's tail latency is legitimately long
- [ ] DO NOT retry blindly — CICS transactions are not idempotent (retry could duplicate charges, MQ messages, file updates)
- [ ] Retries are only safe if you implement idempotency keys in the mainframe adapter layer
- [ ] Without idempotency: on timeout, you're in an "unknown state" — the transaction may have completed but the response was lost
- [ ] Design for the ambiguous case: queue for manual review, or implement a "check-then-act" pattern (query transaction status before retrying)

### Red Flags
- Setting aggressive timeouts on mainframe calls (will false-positive constantly given the long tail)
- Retrying non-idempotent mainframe transactions without idempotency protection

### Reference Answer
Mainframe integration requires special care. Timeout: 4-5 seconds (above the p99.9 of 3 seconds). Aggressive timeouts would constantly false-positive given the mainframe's legitimately long tail — caused by batch interference, disk I/O, and shared LPAR resource contention. Retries: DO NOT retry automatically. A CICS transaction that updates a VSAM file, posts to MQ, and updates DB2 is not idempotent — retrying could create duplicate records, double-post messages, or corrupt file state. If the call times out: (1) You don't know if it succeeded — log the ambiguous state. (2) Implement a "status check" API: before retrying, query the mainframe for the transaction result (did order 12345 get processed?). (3) If confirmed not-processed: safe to retry. If confirmed processed: return success. If unknown: queue for manual review. Long-term: build an idempotency layer in the adapter — mainframe calls carry an idempotency key; the adapter checks if the key was already processed before forwarding to CICS.

---

## Q6: Explain the difference between full jitter, equal jitter, and decorrelated jitter. For a system with 10,000 concurrent clients retrying against a recovering service, which would you choose and why?

### Key Points (self-grade checklist)
- [ ] Full jitter: `random(0, base * 2^attempt)` — maximum spread, retry can happen anywhere in the window
- [ ] Equal jitter: `base * 2^attempt / 2 + random(0, base * 2^attempt / 2)` — guaranteed minimum wait, random upper half
- [ ] Decorrelated jitter: `random(base, previous_sleep * 3)` — each delay is random but correlated with the previous, smoother spread
- [ ] For 10,000 concurrent clients: full jitter — AWS's analysis shows it produces the fewest total requests and fastest recovery
- [ ] Full jitter maximizes desynchronization because some clients retry almost immediately (finding the service recovered) while others wait longer

### Red Flags
- Using exponential backoff without any jitter (synchronized retry waves)
- Not knowing that AWS recommends full jitter as the default

### Reference Answer
With 10,000 clients, I'd choose full jitter: `sleep = random(0, min(cap, base * 2^attempt))`. The variants differ in how they distribute retry timing: Full jitter allows retries anywhere from 0 to the max backoff — maximum spread. Some clients retry immediately (and discover the service recovered), while others wait the full interval. This produces the fastest recovery time and lowest total retry count in AWS's simulations. Equal jitter guarantees at least half the backoff period before retrying — useful when you want a minimum "cool down" but with 10K clients, the minimum wait is less important than maximum spread. Decorrelated jitter ties each delay to the previous one — smoother individual client behavior but less global desynchronization. AWS's analysis with thousands of simulated clients showed full jitter consistently produced fewer total calls and faster system recovery than equal or decorrelated. For 10K concurrent retriers against a recovering service, full jitter gives the service the best chance to recover by spreading the load most uniformly across time.

---

## Q7: A developer implements retries with 3 attempts at every service layer. Your architecture has 4 layers: Mobile App → API Gateway → Order Service → Payment Service → Database. Calculate the worst-case retry amplification and explain how to fix it.

### Key Points (self-grade checklist)
- [ ] Each layer retries 3 times: 4 layers × 3 retries = 3^4 = 81 requests hitting the database for one user action (worst case)
- [ ] Actually: 1 original + 3 retries = 4 attempts per layer, so 4^4 = 256 database calls per user request (if all fail)
- [ ] In practice with partial failures, amplification is between 3x and 81x — devastating for a struggling DB
- [ ] Fix: retry at ONE layer only — the outermost (API Gateway or Mobile App)
- [ ] Inner layers should fail fast and return errors; the outermost layer decides whether to retry the entire operation

### Red Flags
- Implementing retries at every layer without calculating the amplification
- Not understanding that retry amplification is multiplicative across layers

### Reference Answer
With 3 retries at 4 layers, worst-case amplification is multiplicative: the mobile app sends 1 request, which with retries becomes 4 attempts at the gateway. Each of those becomes 4 attempts at Order Service, each of those becomes 4 at Payment, each becomes 4 at the database. Worst case: 4^4 = 256 database requests for a single user action. Even with 50% failure rate, you're looking at 10-50x normal load on the database — precisely when it's struggling. Fix: (1) Retry at the OUTERMOST layer only (mobile app or API gateway). (2) All inner layers FAIL FAST — return the error immediately to the caller. (3) The outermost layer retries the entire operation end-to-end with backoff and jitter. (4) Each inner layer's "retry budget" is zero — they're not allowed to retry because they don't know about the retries happening above them. This gives you controlled retry behavior: exactly 3 total attempts per user action, not 81 or 256.

---

## Q8: Your team uses an HTTP client library with a default timeout of "infinite" (wait forever). A senior SRE argues that every outbound call needs an explicit timeout. Another engineer says "the library handles it." Who's right and what evidence supports the position?

### Key Points (self-grade checklist)
- [ ] The SRE is correct — infinite timeout = silent resource leak during any downstream hang
- [ ] Most HTTP client libraries default to no timeout or unreasonably long timeouts (30-120 seconds)
- [ ] One stuck connection per second × infinite timeout = unbounded thread/connection accumulation → pool exhaustion → cascading failure
- [ ] Every outbound call needs: connect timeout (TLS handshake) + read timeout (response body)
- [ ] Evidence: the AWS article cites a real incident where a 20ms socket timeout that didn't cover TLS handshake caused failures after deployment

### Red Flags
- Trusting library defaults for timeout configuration
- Setting only one timeout (e.g., socket timeout) without covering all phases (connect, TLS, read)

### Reference Answer
The SRE is categorically correct. Most HTTP client libraries default to infinite timeout or "implementation-defined" (often 0 = no timeout). This means a single hung downstream connection holds a thread/connection permanently. With 100 such connections accumulating per minute, you exhaust your pool in minutes and cascade to total failure. The evidence: the AWS Builders' Library describes a production incident where a 20ms socket-receive timeout was set, but the TLS handshake phase had NO timeout — causing failures only after deployments when TLS caches were cold. The lesson: set timeouts at EVERY phase: (1) connection timeout (TCP handshake, ~1-2 seconds max), (2) TLS timeout (handshake, ~2-5 seconds), (3) request/read timeout (waiting for response, based on downstream p99.9). Never trust "the library handles it" — verify by checking the documentation for your specific client library and explicitly configuring each phase.

---

## Q9: After implementing exponential backoff for your retry logic, you notice during a regional database failure that all your service instances retry in synchronized waves — creating periodic load spikes that prevent the database from recovering. What's missing and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Exponential backoff without jitter causes synchronized retries: all clients failed at the same time, so they all retry at the same exponential intervals
- [ ] Attempt 1: all retry at +100ms. Attempt 2: all retry at +200ms. Attempt 3: all retry at +400ms. Periodic spikes.
- [ ] Add FULL jitter: `sleep = random(0, base * 2^attempt)` — randomizes the retry timing across the interval
- [ ] Jitter spreads the retries uniformly across time instead of concentrated at fixed offsets
- [ ] Without jitter, exponential backoff just creates spaced-out synchronized waves instead of continuous synchronized retries

### Red Flags
- Thinking exponential backoff alone is sufficient (it's not — without jitter, it creates periodic waves)
- Not understanding that all clients failing simultaneously will retry simultaneously without randomization

### Reference Answer
Exponential backoff alone just converts continuous retry pressure into periodic synchronized bursts. All 1000 instances failed at t=0, so they all retry at t+100ms, t+200ms, t+400ms — three concentrated spikes that hammer the recovering database at precisely the wrong moments. The fix: add full jitter. Instead of `sleep = base * 2^attempt`, use `sleep = random(0, base * 2^attempt)`. Now instance A retries at +73ms, instance B at +12ms, instance C at +99ms (attempt 1), then A at +156ms, B at +31ms, C at +189ms (attempt 2). The retries spread uniformly across each interval. The database receives steady, manageable load instead of periodic spikes. This is the critical insight from the AWS article: exponential backoff without jitter is barely better than immediate retry for synchronized failures. Always combine backoff WITH jitter.

---

## Q10: Your token bucket for retry limiting has 500 tokens with a refill rate of 10 tokens/second. During a 2-minute outage, how does this behave, and what happens when the downstream recovers?

### Key Points (self-grade checklist)
- [ ] During outage: retries consume tokens. At high failure rate, 500 tokens exhaust in seconds (e.g., 500 concurrent failures = instant exhaustion)
- [ ] Once empty: retries STOP. The service fails fast without adding load to the downstream. The bucket provides automatic back-pressure.
- [ ] The 10 tokens/sec refill means only 10 retries per second are allowed during sustained outage — preventing retry storms
- [ ] When downstream recovers: the bucket refills at 10/sec. Retries resume gradually (not all at once), giving the downstream a gentle ramp
- [ ] The bucket acts as a natural circuit breaker: limited retry budget during failure, gradual recovery after

### Red Flags
- Not understanding that the bucket limits TOTAL retry volume, not per-request retries
- Thinking the system retries at full rate throughout the outage (that would defeat the purpose)

### Reference Answer
The token bucket behavior during a 2-minute outage: (1) Outage starts — failures trigger retries, consuming tokens rapidly. If 500 simultaneous requests fail, the bucket empties immediately. (2) Bucket empty — retries stop. The service returns errors immediately (fail-fast) without adding any load to the struggling downstream. Only the 10 tokens/sec refill rate allows occasional retries — like a heartbeat checking if the downstream recovered. (3) During the outage — effectively 10 retries/sec total (the refill rate), regardless of how many requests fail. This prevents retry storms. (4) Downstream recovers — the occasional retry (from refill tokens) succeeds. The bucket now refills faster than retries consume it (since retries succeed and aren't needed). Within 50 seconds (500 / 10), the bucket is full again and the system resumes normal operation. The elegance: the bucket provides automatic proportional back-pressure — zero retry flood during failure, gradual recovery after.

---
