# Flow: 03 — Housing Project Management

**Features referenced:** F03-001 (Project Register), F03-002 (Project Documents & Media), F03-003 (Publish & Approval), F03-004 (Project History & Search)

**Actors:** Super Administrator, Engineering Officer (create), Housing/Estate/Accounts Officer (view), Approver, Auditor, Citizen (published only).

```mermaid
flowchart TD
    A[Draft project] --> B[Attach documents & media]
    B --> C[Submit for approval]
    C --> D[Configured multi-level review]
    D -->|Rejected / Sent Back| A
    D -->|Approved| E[Publish]
    E --> F[Project visible to citizens]
    A --> G[Every event recorded to project history timeline]
    C --> G
    E --> G
    G --> H[Authorised search / export of history]
```

**Reading guide:** Publication (E) is the gate between "internal draft" and "citizen-visible" — it's the same gate F04 and F05 point back to for their own publish steps. The history timeline (G) accumulates every state change so an auditor can reconstruct a project's full lifecycle later.
