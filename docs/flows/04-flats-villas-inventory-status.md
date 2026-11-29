# Flow: 04 — Flats/Villas Inventory & Status

**Features referenced:** F04-001 (Unit Register), F04-002 (Unit Pricing & Charges), F04-003 (Unit Documents & Media), F04-004 (Unit Status Lifecycle), F04-005 (Post-Publish Change Approval)

**Actors:** Super Administrator, Engineering Officer (create), Housing/Estate/Accounts Officer (view), Approver, Auditor, Citizen (published only).

```mermaid
flowchart TD
    A[Draft unit + pricing + documents] --> B{Approval configured?}
    B -->|Yes| C[Submit / approve]
    B -->|No| D[Save directly]
    C --> E((Unit: Available))
    D --> E

    E --> F((Booked)) --> G((Payment in progress)) --> H((Allotted)) --> I((Registered)) --> J((Possessed))
    F --> K((Cancelled)) --> L((Refunded)) --> E

    E --> M{Post-publish change proposed?}
    M -->|Yes| N[Configured review]
    N -->|Approved| O[Released — citizen view refreshed]
    N -->|Rejected| E
    O --> E
```

**Reading guide:** The circular nodes trace F04-004's unit status lifecycle — this is the single most important state machine in the whole system, since almost every other module (07 Booking, 08 Payment, 09 Allotment/Registration/Possession, 10 Cancellation) exists to move a unit along this line. A unit only ever has one current status; the citizen-facing inventory search (Module 06) reflects it live.
