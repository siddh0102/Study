# Test — Transactions

> Source: *Designing Data-Intensive Applications* (Kleppmann), Ch. 7
> Questions: 10 scenario-based

---

## Q1: A product manager asks you why two users who simultaneously tried to register the same username both got a success message, but one ended up with a different username. Your database is running at the default "Read Committed" isolation level. Explain what happened and how you'd fix it.

### Key Points (self-grade checklist)
- [ ] Read Committed doesn't prevent phantoms or write skew — two concurrent transactions can both check "username not taken" and both insert
- [ ] This is a phantom read + write skew pattern: the condition checked (username availability) is invalidated by a concurrent insert
- [ ] Fix options: unique constraint at the DB level (most robust), serializable isolation, or explicit locking on a "usernames" table
- [ ] A unique constraint is the simplest and most performant solution — the DB rejects the duplicate at insert time
- [ ] Explain why the application-level check-then-insert pattern is inherently racy without proper isolation

### Red Flags
- Thinking Read Committed prevents all concurrency issues
- Not recognizing this as a phantom/write-skew problem

### Reference Answer
Read Committed only prevents dirty reads and dirty writes — it does NOT prevent two transactions from simultaneously checking "is this username taken?" and both finding it available. Both proceed to insert, and without a unique constraint, both succeed. The fix is simple: add a UNIQUE constraint on the username column. The database will reject one insert at the storage level regardless of isolation. If the application needs to handle this gracefully, catch the constraint violation and prompt the user for an alternative. Relying on application-level "check then insert" without constraints is always a race condition under concurrent load.

---

## Q2: Your e-commerce platform has a "flash sale" feature. During a recent sale, the inventory count for a popular item went negative — 500 units were sold but only 200 existed. The team is using read-modify-write cycles to decrement inventory. Diagnose and fix.

### Key Points (self-grade checklist)
- [ ] This is the classic lost-update problem: multiple transactions read the same count, compute count-1, and write — overwriting each other
- [ ] Read-modify-write without protection allows N concurrent decrements to all read "200" and write "199"
- [ ] Fix 1: Atomic update — `UPDATE inventory SET count = count - 1 WHERE count > 0`
- [ ] Fix 2: SELECT FOR UPDATE to lock the row during the read-modify-write cycle
- [ ] Fix 3: Compare-and-set — `UPDATE ... WHERE count = [previously-read-value]` with retry on failure
- [ ] Explain why Snapshot Isolation alone doesn't prevent this (it protects reads but not concurrent write-modify-write)

### Red Flags
- Suggesting "just use transactions" without specifying isolation level or locking strategy
- Not understanding that standard isolation levels below Serializable allow lost updates

### Reference Answer
This is a textbook lost-update scenario. Multiple concurrent transactions read inventory=200, compute 199, and write 199 — each believing it was the only one decrementing. The simplest fix is an atomic update: `UPDATE inventory SET count = count - 1 WHERE item_id = ? AND count > 0`. This executes atomically in the database — no application-level read-modify-write needed. The `WHERE count > 0` clause prevents going negative. If business logic is more complex, use `SELECT ... FOR UPDATE` to lock the inventory row, read the count, validate, and update within a single transaction. This serializes access to that row.

---

## Q3: Your hospital scheduling system allows doctors to go off-call. The invariant is "at least one doctor must always be on call." Two doctors simultaneously request to go off-call, and the system lets both through, leaving zero on call. What concurrency phenomenon is this, and how would you architect a solution?

### Key Points (self-grade checklist)
- [ ] This is write skew — two transactions read overlapping data (count of on-call doctors), then make decisions that together violate an invariant
- [ ] Neither transaction writes to the same row (each updates their own record), so row-level locking doesn't help
- [ ] Standard isolation levels below Serializable don't prevent write skew
- [ ] Solution 1: Materializing the conflict — create a "schedule lock" row and SELECT FOR UPDATE on it
- [ ] Solution 2: Serializable isolation (SSI in PostgreSQL detects the cycle and aborts one transaction)
- [ ] Solution 3: Application-level distributed lock on the "off-call decision" operation

### Red Flags
- Confusing write skew with lost updates (lost updates involve the same row)
- Suggesting row-level locking on the doctor's own record (doesn't prevent the concurrent read of the aggregate count)

### Reference Answer
This is write skew — the trickiest concurrency anomaly. Each doctor reads "2 doctors on call," concludes it's safe to go off-duty, and updates their own row. Neither writes to the same row, so row-level locks are useless. The cleanest fix is materializing the conflict: create a dedicated "on-call-schedule" row (or table) that both transactions must SELECT FOR UPDATE before making changes. This forces serialization through a shared lock point. Alternatively, use Serializable Snapshot Isolation (PostgreSQL 9.1+), which detects that both transactions' reads would be invalidated by the other's write and aborts one. The key insight is that the conflict is at the logical/invariant level, not the row level.

---

## Q4: A stakeholder asks you to explain why your financial transfer system needs Serializable isolation when "all the other services use Read Committed and work fine." How do you make the case?

### Key Points (self-grade checklist)
- [ ] Financial transfers involve multi-row operations where invariants (total balance conservation) must hold
- [ ] Read Committed allows read skew (inconsistent snapshots), lost updates, write skew, and phantoms
- [ ] A balance transfer that reads Account A and Account B must see a consistent snapshot — Read Committed doesn't guarantee this
- [ ] The cost of a financial anomaly (money lost, regulatory violation) far exceeds the performance cost of Serializable
- [ ] Acknowledge the performance trade-off and suggest Serializable only for the financial paths, not the entire application

### Red Flags
- Not being able to articulate specific anomalies that Read Committed allows
- Suggesting Serializable for everything without acknowledging the performance impact

### Reference Answer
Read Committed works for most services because they do simple single-row operations where the allowed anomalies (read skew, lost updates, write skew) either don't apply or are acceptable. Financial transfers are different: debit one account and credit another. With Read Committed, a concurrent report could see the debit but not the credit (read skew), showing money vanishing. Concurrent transfers could suffer lost updates on the same account. Write skew could allow overdrafts. The cost of getting this wrong — regulatory fines, reconciliation failures, customer trust — far exceeds the ~20-30% performance hit of Serializable. I'd apply Serializable only to the financial transfer paths, not globally, to contain the performance impact.

---

## Q5: Your team wants to use Redis (single-threaded, serial execution) for a high-volume leaderboard service. A colleague argues that serial execution can't possibly handle your throughput. Under what conditions is serial execution viable, and when would you advise against it?

### Key Points (self-grade checklist)
- [ ] Serial execution works when transactions are short (microseconds) and data fits in memory
- [ ] Redis achieves 100K+ ops/sec because each operation is simple and in-memory — no disk I/O
- [ ] Serial execution fails when transactions require disk I/O, network calls, or complex computation
- [ ] A leaderboard with simple ZADD/ZRANGE operations is an ideal fit for serial execution
- [ ] Contrast with a transaction that needs to call an external API or perform a complex calculation — serial execution would bottleneck

### Red Flags
- Dismissing serial execution without understanding that throughput depends on per-transaction duration, not just concurrency
- Not recognizing that Redis-style serial execution is specifically for in-memory, sub-millisecond operations

### Reference Answer
Serial execution is viable when transactions are extremely short and entirely in-memory. Redis processes 100K-500K operations per second on a single thread because each ZADD or ZRANGE completes in microseconds with no I/O waits. For a leaderboard — increment scores, fetch top-N — this is ideal. Serial execution becomes unviable when transactions require disk access, network calls, or significant computation (anything that would block the single thread and stall all other transactions). I'd advise against it for operations like "update the leaderboard AND call a notification API" — the network call would block everything. Keep the serial-execution path to pure in-memory data manipulation and handle external calls asynchronously.

---

## Q6: During a code review, you notice a colleague is using Snapshot Isolation and assumes it prevents all concurrency bugs. They have a booking system where users check availability then insert a reservation. What vulnerability are you concerned about, and how would you address it?

### Key Points (self-grade checklist)
- [ ] Snapshot Isolation does NOT prevent write skew or phantoms for writes
- [ ] The "check availability then book" pattern is vulnerable to phantoms: two users both see "available" and both book
- [ ] Snapshot Isolation protects reads (consistent snapshot) but not concurrent write decisions based on those reads
- [ ] Fix: SELECT FOR UPDATE on the time slot (or a materializing row), serializable isolation, or optimistic concurrency with conflict detection at commit
- [ ] Explain the specific vulnerability: both transactions see the same consistent snapshot showing the slot as available

### Red Flags
- Believing Snapshot Isolation is equivalent to Serializable
- Not understanding the phantom problem in the booking context

### Reference Answer
I'd be concerned about phantoms and write skew in the booking flow. With Snapshot Isolation, two concurrent transactions both read "time slot available" from their consistent snapshots, then both insert a reservation. Neither sees the other's insert (it hasn't committed yet), so both succeed — double-booking. Snapshot Isolation protects reads but doesn't prevent this write-based conflict. I'd fix it with: (1) a unique constraint on (resource_id, time_slot) so the DB rejects the duplicate, (2) SELECT FOR UPDATE on a "slot availability" row to serialize access, or (3) upgrading to Serializable Snapshot Isolation (PostgreSQL SSI), which detects this pattern and aborts one transaction. The unique constraint is the most defensive — it works regardless of isolation level.

---

## Q7: Your system uses optimistic concurrency with Serializable Snapshot Isolation (SSI). During a load test, you observe a 40% transaction abort rate. The product team is concerned about user experience. What's happening and how do you address it?

### Key Points (self-grade checklist)
- [ ] SSI is optimistic — it proceeds without locks but aborts transactions whose read premises are invalidated by concurrent commits
- [ ] High abort rates indicate high contention — many transactions reading and writing the same data
- [ ] Options: reduce transaction scope (read less, write less), partition hot data, use explicit locking (2PL) for high-contention paths
- [ ] Application must handle aborts gracefully with automatic retry + exponential backoff
- [ ] Consider whether some transactions can be restructured to reduce read-write overlap

### Red Flags
- Recommending switching to 2PL globally without acknowledging it introduces deadlocks and lower throughput
- Not understanding that SSI abort rates are a function of contention level

### Reference Answer
SSI's optimistic approach means transactions proceed without blocking but get aborted at commit if their reads were invalidated. A 40% abort rate means extreme contention — many transactions are touching the same data. I'd address this in layers: (1) reduce transaction scope — perhaps the transaction reads more than it needs to, widening the conflict window; (2) partition hot data so fewer transactions compete; (3) for the highest-contention operations, consider switching those specific paths to explicit locking (SELECT FOR UPDATE) which blocks instead of aborting — better UX at the cost of some throughput; (4) ensure the application retries aborted transactions automatically with backoff. SSI is optimal for low-to-moderate contention; for hot-spot operations, pessimistic locking may actually be better.

---

## Q8: A developer argues that since your service uses database transactions, you don't need idempotency keys for your API. Explain why they're wrong.

### Key Points (self-grade checklist)
- [ ] Transactions guarantee atomicity WITHIN the database, but the client-server interaction is not transactional
- [ ] Scenario: transaction commits successfully, but the response is lost (network blip) — client never receives the ack
- [ ] Client retries the request — now you have a duplicate operation (e.g., double charge)
- [ ] The database sees two separate, valid transactions — it has no idea one is a retry
- [ ] Idempotency keys allow the server to detect "I already processed this" and return the cached result

### Red Flags
- Believing database transactions make network interactions reliable
- Not understanding the gap between "committed in DB" and "acknowledged to client"

### Reference Answer
Transactions guarantee all-or-nothing within the database, but they don't protect the network between the client and the server. Consider: the client sends a "charge $50" request, the transaction commits successfully, but the HTTP response is lost due to a network blip. The client sees a timeout, assumes failure, and retries. The database happily processes a second, perfectly valid "charge $50" transaction — it has no memory of the first being "the same operation." Idempotency keys solve this: the client attaches a unique ID to each logical operation, and the server checks "have I already processed key=abc123?" before executing. If yes, return the stored result. This closes the gap that transactions alone cannot cover.

---

## Q9: You're designing a reporting system that runs complex analytical queries spanning millions of rows. These queries take 30-60 seconds. Should they run against the production database? What isolation concerns arise?

### Key Points (self-grade checklist)
- [ ] Long-running analytical queries on production can block writers (under 2PL) or hold MVCC snapshots that prevent vacuum/cleanup
- [ ] Snapshot Isolation is ideal for analytics: the query sees a consistent point-in-time snapshot without blocking writes
- [ ] Run analytics against a read replica to avoid impacting production write performance
- [ ] Without Snapshot Isolation, a 60-second query may see inconsistent data (read skew) as rows change mid-query
- [ ] Consider dedicated OLAP stores (data warehouse) for heavy analytical workloads

### Red Flags
- Running long queries on the primary without considering impact on write throughput
- Not recognizing that Read Committed allows read skew during long-running queries

### Reference Answer
Long analytical queries should NOT run against the production primary — they hold resources for 30-60 seconds, which under 2PL would block concurrent writes, and under MVCC holds old row versions preventing cleanup. I'd run them against a read replica configured with Snapshot Isolation, which gives the query a consistent point-in-time view without blocking anything. Read Committed would be insufficient — during a 60-second scan, other transactions modify data, causing the query to see an inconsistent mix of before-and-after states (read skew). For heavy analytics, I'd consider replicating to a dedicated warehouse (Snowflake, BigQuery) where OLAP-optimized engines handle these workloads without any production impact.

---

## Q10: Your team is split on whether to use application-level locking (Redis distributed lock) or database-level Serializable isolation to prevent double-spending in a wallet service. What are the trade-offs of each approach?

### Key Points (self-grade checklist)
- [ ] Database Serializable: correct by construction (DB handles conflicts), but limited to single-DB transactions and has performance cost
- [ ] Redis lock: works across services/databases, but introduces distributed systems failure modes (lock expiry during GC pause, split-brain)
- [ ] Serializable has well-understood semantics — the DB guarantees safety; Redis locks require careful implementation (fencing tokens, TTL management)
- [ ] If the wallet is in a single database, Serializable is simpler and safer
- [ ] If the operation spans multiple services, you may need the distributed lock, but must add fencing tokens

### Red Flags
- Treating Redis locks as equivalent to database transactions in terms of safety guarantees
- Not mentioning the clock/GC pause vulnerability of distributed locks without fencing tokens

### Reference Answer
If the wallet lives in a single database, I'd strongly prefer Serializable isolation — the DB guarantees correctness without any application complexity, handling all edge cases internally. The ~20% throughput reduction is a known, bounded cost. Redis distributed locks are necessary when the operation spans multiple systems (e.g., check balance in DB A, charge in DB B), but they're fundamentally less safe: a GC pause can cause the lock to expire while the holder still thinks it's active, leading to concurrent access. If you must use Redis locks, add fencing tokens — a monotonically increasing number that downstream services validate, rejecting operations from expired lock holders. For a single-DB wallet, though, Serializable is simpler, safer, and battle-tested.

---
