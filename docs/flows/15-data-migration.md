# Flow: 15 — Data Migration

**Features referenced:** F15-001 (Migration Templates & Validation), F15-002 (Project/Unit Bulk Import), F15-003 (Booking/Applicant Bulk Import), F15-004 (Document Metadata Bulk Link), F15-005 (Trial/Final Reconciliation & Cutover)

**Actors:** Super Administrator (full), Engineering Officer (view), Auditor.

```mermaid
flowchart TD
    A[Prepare migration template] --> B[Upload & validate]
    B --> C[Resolve exceptions]
    C --> D[Approve import readiness]
    D --> E[Trial load]
    E --> F[Reconcile]
    F -->|Mismatch| G[Resolve]
    G --> E
    F -->|Clean| H[Final load]
    H --> I[Validate]
    I --> J[Sign off / cutover]
```

**Reading guide:** This is the one-time, pre-launch module — its outputs (projects, units, bookings, documents) become the seed data every other module's fixtures/live data start from (see `docs/04-MOCK-DATA-STRATEGY.md` for how the prototype seeds equivalent data without a real migration run).
