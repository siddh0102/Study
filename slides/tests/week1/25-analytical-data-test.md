# Test — Managing Analytical Data

> Source: *Software Architecture: The Hard Parts*, Ch. 14 — "Managing Analytical Data"
> Questions: 9 scenario-based

---

## Q1: Your company runs a mainframe-based OLTP system (COBOL/DB2). Every night at 2 AM, a batch job runs complex reports directly against the production DB2 tables, causing transaction latency to spike for late-night processing. Leadership asks you to "fix the batch window problem" as part of a modernization initiative. What's your approach?

### Key Points (self-grade checklist)
- [ ] Identifies the core problem: mixing OLTP and OLAP workloads on the same data store creates destructive interference
- [ ] Proposes decoupling reporting from the operational store as the lowest-risk first modernization move
- [ ] Discusses CDC (Change Data Capture) or periodic extracts to populate a separate analytical store
- [ ] Explains that this reduces mainframe load without changing any transactional behavior (low risk)
- [ ] Mentions the strangler fig for analytics: redirect reports to the new store one by one, sunset mainframe batch reports incrementally

### Red Flags
- Suggesting "just schedule batch jobs better" without addressing the architectural coupling
- Proposing to migrate the entire OLTP system first (much higher risk than decoupling reporting)
- Not recognizing that separating analytical workloads is the classic lowest-risk first move

### Reference Answer
This is the textbook "operational + analytical in one store" anti-pattern. My approach: decouple reporting first. Stand up a separate analytical store (data warehouse or lakehouse), replicate data from mainframe DB2 via CDC or scheduled extracts, and redirect batch reports to the new store. This eliminates the batch window problem entirely — reports run against a dedicated read-optimized store without touching production tables. This is the lowest-risk modernization move because you change zero transactional behavior. Implement incrementally: migrate one report at a time (strangler fig for analytics), validate outputs match, then sunset the mainframe batch job. Once reporting is decoupled, you have freed capacity on the mainframe and created room for operational modernization without worrying about breaking reporting dependencies.

---

## Q2: A data engineering team proposes building a centralized data warehouse (Snowflake) to serve 12 domain teams' analytics needs. Each domain team currently has their own ad-hoc reporting. The central team has 4 engineers. What concerns would you raise about this approach at scale?

### Key Points (self-grade checklist)
- [ ] Identifies the central team bottleneck: 4 engineers serving 12 domain teams means every new report request queues up
- [ ] Discusses the ETL brittleness: 12 source systems means 12 ETL pipelines, each of which breaks when a source schema changes
- [ ] Mentions the alternative: data mesh, where domain teams own their own analytical data products
- [ ] Acknowledges the warehouse approach's strengths: mature tooling, centralized governance, high data quality
- [ ] Proposes evaluating organizational maturity to determine if data mesh is feasible for this organization

### Red Flags
- Accepting the centralized approach without questioning the scaling bottleneck
- Dismissing data warehouses entirely in favor of data mesh without assessing organizational readiness
- Not considering that 4 engineers maintaining 12 pipelines will become a chronic bottleneck

### Reference Answer
The 4-person central team serving 12 domains is the key risk. Data warehouses work well when reporting needs are stable and limited, but with 12 domains each generating new analytics requests, the central team becomes a bottleneck — every new dashboard, every new metric requires their bandwidth. Additionally, 12 ETL pipelines means 12 fragile connections that break whenever a source schema changes. My questions: How often do domain teams need new reports? If frequently, the central team cannot keep up. I would evaluate a data mesh approach where each domain team publishes its own analytical data products using shared infrastructure. The central team becomes a platform team (providing self-serve tools) rather than a service team (building every pipeline). The trade-off: data mesh requires organizational maturity — each domain team must treat data as a product with documentation and SLOs. If the org is not ready, a warehouse with a clear prioritization framework may be the pragmatic near-term answer.

---

## Q3: Your company built a data lake on S3 two years ago. Teams were told to "just dump everything there and we'll figure out analytics later." Now you have 50 TB of data that nobody can find or trust — no catalog, no schema documentation, no freshness guarantees. Leadership asks you to "make the data lake useful." What's your recovery plan?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "data swamp" anti-pattern — a data lake without governance
- [ ] Proposes implementing a data catalog as the first step (discoverability)
- [ ] Discusses adding schema enforcement via a lakehouse layer (Delta Lake, Iceberg) for ACID guarantees
- [ ] Recommends defining ownership: each dataset must have an owner team responsible for quality and documentation
- [ ] Mentions the "data as a product" mindset — datasets need SLOs, documentation, and freshness guarantees

### Red Flags
- Proposing to delete everything and start over (wasteful and politically impossible)
- Adding more data without fixing the governance problem first
- Not addressing the ownership question (who is responsible for data quality?)

### Reference Answer
This is a classic data swamp — the predictable failure mode of "store everything, govern nothing." Recovery plan: (1) Implement a data catalog (AWS Glue Catalog, Amundsen, DataHub) — you cannot use data you cannot find. Start by cataloging the highest-value datasets based on query patterns. (2) Add a lakehouse layer (Delta Lake or Iceberg) on top of S3 — this adds ACID transactions, schema enforcement, and time travel without migrating data. (3) Assign ownership: every dataset gets an owner team who is responsible for documentation, freshness SLOs, and data quality. Unowned datasets get a 90-day sunset notice. (4) Establish governance rules going forward: no new data enters the lake without a catalog entry, schema definition, and owner. This is fundamentally a "data as a product" transformation — the technology exists, but the discipline of ownership and documentation is what turns a swamp back into a lake.

---

## Q4: You're designing the data architecture for a modernization where 10 domain teams are migrating off a shared mainframe. The organization is considering a data mesh. Three of the teams have strong engineering cultures; the other seven have primarily business analysts who write SQL and use BI tools. Can data mesh work here?

### Key Points (self-grade checklist)
- [ ] Identifies the organizational maturity gap: data mesh requires each domain team to be capable of publishing data products (engineering skill)
- [ ] Recognizes that 7 teams without engineering culture cannot independently operate data pipelines
- [ ] Proposes a hybrid: data mesh for the 3 capable teams, platform-supported data products for the 7 less mature teams
- [ ] Discusses the self-serve platform requirement: the platform must be simple enough for analyst-heavy teams to use
- [ ] Mentions that data mesh is an organizational pattern, not a technology choice — it fails without engineering capability across teams

### Red Flags
- Recommending full data mesh without addressing the capability gap in 7 teams
- Dismissing data mesh entirely because some teams are not ready (the 3 strong teams can benefit immediately)
- Not distinguishing between "the org is not ready" and "some teams are not ready"

### Reference Answer
Data mesh requires each domain team to own and publish data products — this requires engineering capability. With 7 of 10 teams primarily staffed with business analysts, full data mesh will fail for those teams. My recommendation: a tiered approach. The 3 strong engineering teams adopt data mesh principles — they publish curated data products with documentation, SLOs, and quality checks. The other 7 teams get a "managed data product" service: the platform team provides a simplified interface (maybe a Dagster/Airflow template + schema registry) that lets analyst-heavy teams define their data products via configuration rather than code, with the platform handling the engineering complexity. Over time, as teams mature, they graduate to full ownership. The platform team's job is to lower the bar for data product publication until even SQL-oriented teams can participate. This is pragmatic — pure data mesh in this org would leave 70% of domains unserved.

---

## Q5: After decomposing your monolith, you have 8 microservices each with their own database. The CFO needs a monthly report that joins data across all 8 services (customer, orders, inventory, shipping, payments, returns, loyalty, and marketing). How do you provide this cross-cutting analytical view without reintroducing coupling?

### Key Points (self-grade checklist)
- [ ] Proposes a dedicated analytical store (warehouse/lakehouse) that aggregates data from all 8 services
- [ ] Discusses the data flow: each service publishes events or provides CDC; the analytical store consumes and denormalizes
- [ ] Emphasizes that this is a read-only analytical view — it does not create operational coupling between services
- [ ] Mentions that the analytical schema (star schema) is fundamentally different from the operational schemas (3NF per service)
- [ ] Discusses ownership: the analytical store is a separate bounded context with its own team or shared responsibility

### Red Flags
- Suggesting the report should query all 8 services in real-time (operational coupling, latency, availability risk)
- Proposing a shared database across services for reporting (defeats the purpose of decomposition)
- Not recognizing that analytical and operational data are separate bounded contexts

### Reference Answer
The CFO's report needs data from 8 services, but that does not mean those services should be coupled at runtime. The solution is a dedicated analytical store — a data warehouse or lakehouse — that aggregates data from all 8 services via event streams or CDC. Each service publishes domain events (OrderPlaced, PaymentProcessed, ShipmentDelivered); the analytical pipeline consumes these and builds a denormalized star schema optimized for reporting. The monthly report queries this analytical store, not the operational services. This maintains service independence: services do not know or care about the report. The analytical store is its own bounded context with a different schema (dimensions and facts vs. normalized tables), different access patterns (full-table scans vs. row-level lookups), and potentially a different owner (data/analytics team). The key principle: operational and analytical data are separate contexts; the analytical layer consumes from operational layers but does not couple them.

---

## Q6: Your team chose a data lakehouse (Delta Lake on S3) for their analytical platform. A compliance officer asks: "How do we ensure GDPR right-to-erasure when customer data is stored in immutable Parquet files across the lake?" How do you address this?

### Key Points (self-grade checklist)
- [ ] Acknowledges the tension: immutable append-only storage conflicts with the right to deletion
- [ ] Discusses Delta Lake's MERGE/DELETE capabilities that enable record-level updates even on Parquet (via version management and file rewriting)
- [ ] Mentions time-travel and vacuum policies: deleted data persists in history until vacuum runs
- [ ] Proposes a data retention policy: vacuum old versions on a schedule that aligns with GDPR timelines
- [ ] Discusses pseudonymization/tokenization as an alternative to physical deletion

### Red Flags
- Claiming GDPR compliance is impossible with a lakehouse (it is possible with proper tooling)
- Not knowing that Delta Lake/Iceberg support record-level deletes on Parquet files
- Ignoring the time-travel retention issue (deletion from current version does not erase history)

### Reference Answer
This is a common concern with data lakes. The lakehouse pattern (Delta Lake, Iceberg) specifically addresses it by supporting record-level MERGE and DELETE operations on top of Parquet files — they work by rewriting affected files in a new version. For GDPR erasure: issue a DELETE for the customer's records, then run VACUUM to physically remove old file versions that contained the data. The key governance decisions: (1) set the time-travel retention window to the shortest acceptable period (e.g., 7 days) to limit exposure, (2) schedule automated VACUUM runs, (3) maintain an erasure audit log proving deletion was executed. An alternative approach: use pseudonymization — replace customer identifiers with tokens, and when erasure is requested, destroy the token mapping. This lets you keep the analytical data (now un-linkable) while satisfying the erasure requirement. Choose based on your legal team's interpretation of "erasure."

---

## Q7: A VP asks: "We're spending $2M/year on our data warehouse ETL pipelines and they break every time a source system changes schema. Is there a better way?" How do you frame the alternatives?

### Key Points (self-grade checklist)
- [ ] Identifies the root problem: ETL pipelines are tightly coupled to source schemas — schema changes cascade into pipeline breaks
- [ ] Discusses the ELT alternative: load raw data first, transform on read (lakehouse pattern) — reduces coupling to source schemas
- [ ] Mentions event-driven ingestion: source systems publish events, decoupling the pipeline from direct schema access
- [ ] Proposes schema contracts between source and analytical teams — source systems commit to a stable publishing interface
- [ ] Frames the answer in business terms the VP cares about: cost, reliability, time-to-new-report

### Red Flags
- Suggesting only "make the ETL pipelines more robust" without addressing the architectural coupling
- Not distinguishing between ETL (transform before load) and ELT (load then transform) approaches
- Being unable to explain the alternatives in business-impact terms

### Reference Answer
The $2M is a symptom of architectural coupling: ETL pipelines directly read source system schemas, so any source change breaks the pipeline. Three alternatives to evaluate: (1) ELT / Lakehouse: load raw data into a lake as-is, transform only at query time. Source schema changes don't break ingestion — they only affect downstream transforms, which are easier to update. (2) Event-driven ingestion: source systems publish standardized domain events to a broker. The analytical pipeline consumes events, decoupled from internal schemas. Schema changes in the source that don't affect the event shape are invisible to analytics. (3) Data mesh: source teams own their analytical data products and commit to a stable publishing contract. When they change their schema, they maintain backward compatibility on the published interface. The common thread: decouple the analytical pipeline from direct database access to source systems. The investment is in stable interfaces between operational and analytical layers rather than in ever-more-complex ETL code.

---

## Q8: You're advising a company choosing between a traditional data warehouse (Snowflake) and a data mesh for their analytics platform. They have 6 domain teams, deploy weekly, and their current analytics needs are primarily standard financial reporting with some ad-hoc exploration. What do you recommend?

### Key Points (self-grade checklist)
- [ ] Evaluates against the actual needs: standard financial reporting is well-served by a warehouse (stable, well-understood queries)
- [ ] Considers organizational factors: 6 teams deploying weekly suggests moderate maturity, not necessarily ready for data mesh complexity
- [ ] Recommends warehouse for the current needs with a path toward mesh if complexity grows
- [ ] Acknowledges data mesh's strengths but argues the organizational overhead is not justified for primarily standard reporting
- [ ] Discusses the "centralized team bottleneck" test: with 6 teams and primarily standard reports, one central team may still be viable

### Red Flags
- Recommending data mesh because "it's the latest trend" without matching it to actual needs
- Not considering the organizational maturity required for data mesh
- Ignoring that standard financial reporting is a warehouse's strongest use case

### Reference Answer
For primarily standard financial reporting with some exploration, a data warehouse is the right starting point. Snowflake excels at exactly this: pre-defined star schemas, SQL-based reporting, strong governance, and mature BI tool integration. Data mesh's value proposition — decentralized ownership, domain-specific data products — solves a problem this organization does not yet have. With 6 teams and standard reports, a central analytics team is not yet a bottleneck. My recommendation: implement Snowflake with well-defined ETL pipelines and clear SLOs. If the organization grows to 15+ teams with diverse, rapidly-changing analytics needs where the central team becomes a bottleneck, THEN evaluate data mesh. The ad-hoc exploration need can be served by a lakehouse layer alongside the warehouse. The principle: match architectural complexity to organizational complexity — do not adopt distributed ownership patterns until centralized ownership is proven insufficient.

---

## Q9: During a modernization program, you've decoupled operational data from analytical data. But now teams discover that their analytics pipeline has a 4-hour lag, and some business decisions require data that is at most 5 minutes old (e.g., real-time fraud detection). How do you handle the different freshness requirements within your analytical architecture?

### Key Points (self-grade checklist)
- [ ] Recognizes that not all analytical consumers have the same freshness requirements — one size does not fit all
- [ ] Proposes a Lambda/Kappa architecture or multi-tier approach: batch for bulk analytics, streaming for real-time use cases
- [ ] Discusses CDC + streaming (Kafka/Kinesis) for the sub-5-minute freshness path
- [ ] Keeps the batch warehouse for standard reporting that tolerates hours of lag
- [ ] Emphasizes that real-time adds complexity and cost — only apply it where the business case justifies it

### Red Flags
- Proposing to make EVERYTHING real-time (over-engineering; most reports do not need it)
- Not distinguishing between use cases that need real-time vs. those that tolerate batch
- Suggesting the operational database should serve real-time analytics directly (reintroducing the original coupling)

### Reference Answer
Different analytical consumers have different freshness needs — the answer is a tiered architecture, not one-size-fits-all. For the fraud detection case (sub-5-minute freshness): implement a streaming pipeline (Kafka + stream processing engine like Flink or Kafka Streams) that consumes CDC events from operational databases in near-real-time and feeds a hot store (Redis, DynamoDB) optimized for low-latency queries. For standard financial reporting (hours are fine): keep the batch warehouse pipeline — it is simpler, cheaper, and sufficient. The architecture becomes two tiers: a "hot path" (streaming, sub-minute freshness, higher cost, used for real-time decisions) and a "cold path" (batch, hours of lag, lower cost, used for historical analysis and reporting). The key principle: real-time adds significant complexity and cost (operational expertise, exactly-once semantics, stream processing). Only invest in it where the business value justifies it — do not make everything real-time because one use case needs it.

---
