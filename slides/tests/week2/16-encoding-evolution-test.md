# Test — Encoding and Evolution

> Source: *Designing Data-Intensive Applications* (Kleppmann), Ch. 4
> Questions: 10 scenario-based

---

## Q1: During a rolling deployment, your service has nodes running v1 (old) and v2 (new) simultaneously. v2 adds a new required field to the response payload. v1 consumers start crashing because they can't parse the response. What went wrong, and what rule was violated?

### Key Points (self-grade checklist)
- [ ] The new field should have been OPTIONAL (with a default), not required — violates forward compatibility
- [ ] Forward compatibility means old code must handle new data gracefully (ignore unknown fields)
- [ ] Making a field required means ALL consumers must understand it — impossible during rolling deployments
- [ ] In Protobuf: new fields must be optional. In JSON: new fields should be ignored by old consumers.
- [ ] Rule: never add a required field in a rolling deployment — old consumers can't understand it yet

### Red Flags
- Not understanding the difference between backward and forward compatibility
- Not knowing that new fields must be optional to support rolling deployments

### Reference Answer
The team violated forward compatibility: old code (v1) received data from new code (v2) containing a field it doesn't understand, and because the field was marked "required," the parser rejected the entire message. The rule: new fields must ALWAYS be optional (or have a default value). During a rolling deployment, old consumers coexist with new producers — old consumers must gracefully ignore fields they don't recognize. In Protobuf: add fields as `optional` with a default; old code skips unknown field numbers. In JSON: consumers should ignore unrecognized keys (most parsers do this by default). In Avro: new fields need defaults so the reader's schema can provide a value when old data lacks the field. The broader principle: never make a breaking change during a rolling deployment — both directions (old reading new, new reading old) must work simultaneously.

---

## Q2: Your team uses Protocol Buffers for inter-service communication. A developer wants to rename a field from `user_name` to `username` for consistency. They say "it's just a rename, it won't break anything." Are they correct? Why or why not?

### Key Points (self-grade checklist)
- [ ] In Protobuf, renaming a field is SAFE — the wire format uses field NUMBERS, not names
- [ ] As long as the field number stays the same, the binary encoding is unchanged
- [ ] Consumers that generated code from the old schema use the old name; consumers with the new schema use the new name — both decode the same bytes correctly
- [ ] This is a key advantage of Protobuf over JSON — names are compile-time convenience, numbers are the wire identity
- [ ] Caveat: if anyone relies on JSON serialization of the protobuf (which uses field names), the rename IS breaking

### Red Flags
- Thinking field renames are breaking changes in Protobuf (they're not, assuming binary wire format)
- Not mentioning the JSON serialization caveat

### Reference Answer
They're correct — in Protocol Buffers, field names are cosmetic. The wire format encodes fields by their numeric tag (field number), not by name. Renaming `user_name` (field 3) to `username` (still field 3) produces identical bytes on the wire. Consumers compiled against the old schema decode perfectly because they look for field number 3 regardless of what it's called in the .proto file. This is a deliberate design choice: names are for human readability in code, numbers are the stable identity on the wire. ONE caveat: if any consumer serializes the protobuf to JSON (using proto's JSON mapping), the JSON field name DOES change from `user_name` to `username`. If partners or systems consume the JSON representation, this IS a breaking change. Check whether any JSON serialization paths exist before renaming.

---

## Q3: You're migrating a mainframe COBOL application to cloud microservices. The mainframe uses fixed-format COBOL copybooks for data interchange. A colleague says "just convert to JSON." What are the schema evolution implications, and what would you actually recommend?

### Key Points (self-grade checklist)
- [ ] COBOL copybooks ARE schemas — they define field names, positions, types, and lengths precisely
- [ ] JSON lacks type enforcement, schema evolution rules, and compact binary encoding — losing capabilities vs copybooks
- [ ] Recommend Avro for data pipelines (CDC, event streams) — its writer/reader schema model handles evolution and maps naturally from copybooks
- [ ] Recommend Protobuf for service-to-service RPC — field numbers provide stable evolution with compact encoding
- [ ] The copybook-to-Avro/Protobuf mapping is mechanical — it's a schema translation, not a redesign

### Red Flags
- Treating the migration as "greenfield" instead of recognizing it as a schema evolution problem
- Choosing JSON for everything without considering evolution, type safety, or performance implications

### Reference Answer
"Just convert to JSON" loses critical properties that the COBOL copybook provides. A copybook is a precise schema: field positions, byte lengths, types (COMP-3 packed decimal, PIC X character, REDEFINES unions). JSON gives you: no type enforcement (numbers lose precision, no int vs float distinction), no evolution rules (how do you add a field without breaking consumers?), and 5-10x larger payloads. My recommendation: (1) For CDC/event pipelines: use Avro. The writer/reader schema model maps naturally to copybook evolution — field names become the stable identity, defaults handle added fields, and Avro's schema registry enforces compatibility rules. CDC tools (Debezium) natively output Avro. (2) For service-to-service RPC: use Protobuf/gRPC. Field numbers provide the stable identity that COBOL byte positions provided. (3) For external/partner APIs: JSON with OpenAPI schemas — human-readable, widely supported, with documented evolution. The migration is a schema translation (copybook → Avro/Protobuf), not a greenfield design.

---

## Q4: Your CDC pipeline uses Avro with a Schema Registry (Confluent). A developer adds a new column to a PostgreSQL table. The CDC connector automatically generates a new Avro schema and tries to register it. The registry rejects the registration with "incompatible schema." What happened and how do you fix it?

### Key Points (self-grade checklist)
- [ ] The Schema Registry enforces compatibility rules (BACKWARD, FORWARD, FULL) on schema evolution
- [ ] The new column was likely added as a required field without a default — violating the configured compatibility mode
- [ ] BACKWARD compatibility: new schema can read old data (new field needs a default for old records that lack it)
- [ ] FORWARD compatibility: old schema can read new data (new field must be optional so old consumers ignore it)
- [ ] Fix: add the column with a default value in the Avro schema, or change the DB column to have a DEFAULT

### Red Flags
- Not knowing what Schema Registry compatibility modes mean
- Bypassing the registry check instead of fixing the schema evolution

### Reference Answer
The Schema Registry is enforcing compatibility rules — likely BACKWARD or FULL compatibility. The new column was auto-generated as a required field without a default value, which violates backward compatibility: consumers using the old schema can't read new records because the new field has no default to fill in when reading old data. Fix: (1) Ensure the new PostgreSQL column has a DEFAULT value — the CDC connector will then generate the Avro field with a corresponding default, satisfying backward compatibility. (2) Or explicitly configure the Avro schema for the connector to mark the new field as a union with null: `["null", "string"]` with default `null`. This tells old consumers to use null when encountering records without the field. (3) If using FULL compatibility: the field must be optional (union with null) AND have a default — satisfying both backward and forward compatibility simultaneously. The registry rejection is WORKING CORRECTLY — it prevented a breaking change from reaching consumers.

---

## Q5: Your team has a Kafka topic with 7-day retention. A producer deployed a new schema version 3 days ago. A consumer that was offline for maintenance is now processing messages from 3 days ago — messages in the OLD schema format. The consumer only understands the new schema. How do you handle this?

### Key Points (self-grade checklist)
- [ ] The consumer must support BACKWARD compatibility — reading old data with the new schema
- [ ] With Avro + Schema Registry: each message carries a schema ID. The consumer fetches the writer's schema from the registry and uses schema resolution to reconcile differences.
- [ ] With Protobuf: old messages have fewer field numbers. The consumer's new schema treats missing fields as default values — this works if new fields were added as optional.
- [ ] Design principle: consumers must handle ALL schema versions within the retention window (7 days)
- [ ] The dead-letter queue may also contain messages in older formats — plan for replay across schema versions

### Red Flags
- Assuming consumers only need to handle the current schema version
- Not understanding that message brokers store messages across multiple schema versions simultaneously

### Reference Answer
This is why backward compatibility is non-negotiable: the consumer's new code must read messages written by the old code (3 days ago). With Avro + Schema Registry: each message header contains the schema ID that was used to write it. The consumer fetches that writer's schema from the registry and uses Avro's schema resolution — matching fields by name, filling defaults for new fields that didn't exist in the old schema, ignoring removed fields. With Protobuf: old messages simply don't have the new field numbers. The consumer's generated code returns default values for those fields (0 for numbers, empty string for strings). This works transparently IF new fields were added as optional. Key principle: any consumer of a Kafka topic must handle ALL schema versions within the retention window. If you keep messages for 7 days, your consumer must successfully parse schemas from up to 7 days ago. This is why Schema Registry compatibility enforcement exists — it prevents producers from writing schemas that will break consumers processing older messages.

---

## Q6: An architect proposes using Python pickle for serializing events between two Python microservices because "they're both Python so it's fine." List every reason this is wrong and what you'd use instead.

### Key Points (self-grade checklist)
- [ ] Language lock-in: if ANY future consumer is non-Python (Go, Java, Node), they can't deserialize pickle
- [ ] Security risk: pickle deserialization can execute arbitrary code — a known remote code execution vector
- [ ] No schema evolution support: adding/removing fields has no defined rules; old pickled objects break unpredictably
- [ ] No cross-version compatibility: different Python versions may produce incompatible pickle formats
- [ ] Performance: pickle is slow compared to purpose-built binary formats (Protobuf, Avro)
- [ ] Use instead: Protobuf for RPC, Avro for events/CDC, or JSON for simple cases

### Red Flags
- Accepting language-specific serialization for data that crosses process boundaries
- Not mentioning the security implications of pickle deserialization

### Reference Answer
This is wrong for every reason that matters: (1) Language lock-in: the moment you need a Go or Java consumer (even for analytics), you're stuck — pickle is Python-only. "They're both Python today" is irrelevant; architecture decisions outlive current implementation choices. (2) Security: pickle deserialization executes arbitrary code. A malicious or corrupted message on Kafka can achieve remote code execution on any consumer — this is a documented, actively-exploited vulnerability class. (3) No schema evolution: add a field to the class? Old pickled objects don't have it — deserialization either crashes or silently loses the attribute. Remove a field? Old objects have extra data that new code doesn't expect. (4) Version fragility: Python version upgrades can change pickle format. (5) Performance: pickle is 10-100x slower than Protobuf for equivalent data. Use instead: Protobuf (for RPC between services), Avro (for events on Kafka with schema registry), or JSON (simple cases where type safety isn't critical). All three support evolution, cross-language consumption, and secure deserialization.

---

## Q7: During a database migration, you discover that old code performing a read-modify-write cycle is silently dropping new fields added by new code. A record written by v2 with field `email_verified=true` is read by v1, modified (name change), and written back — the `email_verified` field disappears. How do you prevent this?

### Key Points (self-grade checklist)
- [ ] This is the "read-modify-write field stripping" problem — old code doesn't know about new fields and drops them on write-back
- [ ] Solution 1: Design serialization to preserve unknown fields during round-trips (Protobuf does this by default — unknown fields are kept in the serialized output)
- [ ] Solution 2: Use partial updates instead of full-object replacement (PATCH semantics — only write the fields you changed)
- [ ] Solution 3: Column-level writes in the database (UPDATE only specific columns, not the entire row)
- [ ] This is why forward compatibility must include "preserve unknown fields" as a requirement, not just "don't crash on unknown fields"

### Red Flags
- Thinking forward compatibility only means "don't crash" (it also means "don't destroy data you don't understand")
- Not recognizing read-modify-write as a data loss vector for schema evolution

### Reference Answer
This is one of the most dangerous schema evolution bugs. "Forward compatibility" isn't just "don't crash on unknown fields" — it's "PRESERVE unknown fields during read-modify-write." Old code reads the record (ignoring `email_verified` because it doesn't know about it), modifies `name`, then writes the ENTIRE object back — without `email_verified`. The field is silently destroyed. Prevention: (1) Serialization format support: Protobuf preserves unknown fields by default — when v1 deserializes a v2 message, unknown field numbers are kept in a raw bytes buffer and re-serialized on write. (2) Partial updates: instead of "read full object, modify, write full object," use PATCH semantics — the v1 code writes ONLY the `name` column/field. `email_verified` is never touched. (3) Database-level: `UPDATE users SET name = 'X' WHERE id = 1` instead of replacing the entire row. (4) If using JSON without framework support: the application must parse into a map/dict that preserves all keys, modify the specific key, and write back the full map including unknown keys.

---

## Q8: You're designing the encoding strategy for a new microservices platform being extracted from a monolith. The platform will have internal RPC between services, event streams on Kafka, external REST APIs for partners, and CDC from legacy databases. What encoding format do you recommend for each dataflow and why?

### Key Points (self-grade checklist)
- [ ] Internal RPC: Protobuf/gRPC — compact, fast, strong schema evolution with field numbers, excellent for synchronous service-to-service calls
- [ ] Event streams (Kafka): Avro — writer/reader schema model, schema registry enforces compatibility, efficient for large volumes (schema stored once per file/topic)
- [ ] External APIs: JSON with OpenAPI specification — human-readable, universally supported, tooling for documentation and testing
- [ ] CDC from legacy: Avro — Debezium natively produces Avro, maps well from COBOL copybooks and DB schemas, schema registry handles evolution
- [ ] The key insight: different dataflows have different requirements, so one format doesn't fit all

### Red Flags
- Using the same format for everything without considering the specific requirements of each dataflow
- Using JSON for high-volume internal communication (wasteful) or Protobuf for external partner APIs (unfriendly)

### Reference Answer
Each dataflow has different requirements — use the right format for each: (1) Internal RPC: Protobuf via gRPC. Compact binary encoding (5-10x smaller than JSON), generated client/server stubs, field-number-based evolution, streaming support. Services are under your control — you can enforce schema upgrades. (2) Event streams (Kafka): Avro with Confluent Schema Registry. The writer/reader schema model is designed for exactly this case — producers and consumers deploy independently, schema registry enforces compatibility at write time, and the compact encoding is efficient for millions of events. (3) External partner APIs: JSON over REST with OpenAPI spec. Partners expect JSON, need human-readable payloads for debugging, and won't install Protobuf tooling. OpenAPI provides documentation, client generation, and contract testing. (4) CDC from legacy: Avro — Debezium outputs Avro natively, COBOL copybook fields map to Avro field names, and the schema registry catches breaking changes from upstream DB modifications before they reach consumers.

---

## Q9: A critical production incident: your Protobuf-based service has a bug where a developer reused field number 7 (which was previously a `string address` field deleted months ago). Old messages in Kafka with the original field 7 are now being incorrectly decoded as the new field type (an `int32 priority`). How did this happen and what process prevents it?

### Key Points (self-grade checklist)
- [ ] Protobuf field numbers are permanent identifiers — once assigned, they must NEVER be reused, even after deletion
- [ ] Old messages on the wire still carry field 7 as a string. The new schema interprets those bytes as int32 — corrupting the data silently.
- [ ] Prevention: use the `reserved` keyword in .proto files to permanently retire field numbers and names
- [ ] `reserved 7;` makes the protobuf compiler reject any attempt to define a new field 7 — compile-time protection
- [ ] Process: code review must catch field number reuse; CI/CD should run `buf breaking` or similar schema compatibility checks

### Red Flags
- Not knowing that field number reuse is a permanent data corruption risk in Protobuf
- Not knowing about the `reserved` keyword as the prevention mechanism

### Reference Answer
This is a field-number reuse bug — one of the most dangerous Protobuf mistakes. Field numbers are the permanent wire identity of each field. Old messages in Kafka (with 7-day retention, or longer in DLQs) still carry field 7 encoded as a string. The new code interprets those same bytes as int32 — producing garbage values or crashes depending on the binary content. Prevention: (1) When removing a field, add `reserved 7;` and `reserved "address";` to the .proto file. The compiler will reject any future attempt to use field number 7 or name "address." (2) CI/CD pipeline: use a schema compatibility checker (Buf CLI's `buf breaking`) that compares the new schema against the previous version and rejects field number reuse. (3) Code review checklist: "Are any previously-used field numbers being reassigned?" (4) Documentation: maintain a "retired field numbers" comment in the .proto file. The `reserved` keyword is the primary defense — it converts a runtime data corruption bug into a compile-time error.

---

## Q10: Your organization uses JSON APIs everywhere. A new principal engineer advocates switching all internal APIs to Protobuf/gRPC. The team pushes back: "JSON works fine, everyone knows it, and we can read the payloads in logs." How do you facilitate this decision?

### Key Points (self-grade checklist)
- [ ] Protobuf advantages: 5-10x smaller payloads, enforced schema evolution, generated client/server stubs, streaming support
- [ ] JSON advantages: human-readable, debuggable with curl, no tooling required, universally supported
- [ ] The "can read payloads in logs" argument is real but solvable (grpcurl, protobuf JSON mapping, tooling)
- [ ] Decision framework: What's the actual pain? Is it payload size (bandwidth costs), evolution safety (breaking changes), or development velocity (manual client/server code)?
- [ ] Pragmatic approach: use Protobuf for high-traffic internal paths where the benefits matter; keep JSON for external APIs and lower-traffic services

### Red Flags
- Dogmatically choosing one format for everything without considering the specific trade-offs
- Dismissing the team's "readability" concern (it's a real operational cost for debugging and on-call)

### Reference Answer
I'd facilitate with a concrete trade-off analysis rather than a blanket decision. Protobuf wins on: (1) Type safety — schema-enforced contracts catch breaking changes at compile time. (2) Performance — 5-10x smaller payloads, faster serialization; matters at high RPS. (3) Evolution safety — field numbers prevent the class of bugs that JSON's lack of schema enforcement allows. (4) Code generation — no manually writing HTTP clients; stubs are generated from .proto files. JSON wins on: (1) Debuggability — `curl` a service, read the response. With Protobuf you need `grpcurl` or decoding tools. (2) Operational simplicity — log messages are human-readable; grep for a value. (3) Lower barrier — new team members are productive immediately. My recommendation: adopt Protobuf/gRPC for high-traffic internal services where payload efficiency, type safety, and evolution rules provide measurable value. Keep JSON for: external APIs (partner expectation), low-traffic admin endpoints (debuggability outweighs efficiency), and any service where the team lacks gRPC operational experience. Migrate incrementally based on demonstrated pain, not ideology.

---
