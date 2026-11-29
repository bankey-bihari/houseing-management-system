# Flow: 11 — Bank Loan / NOC Management

**Features referenced:** F11-001 (NOC Request Capture), F11-002 (Scrutiny & Approval), F11-003 (Letter Issuance & Download), F11-004 (Reissue, Withdraw & History)

**Actors:** Citizen (request), Housing/Estate Officer (NOC desk), Accounts Officer (view), Approver, Auditor.

```mermaid
flowchart TD
    A[Draft NOC request] --> B[Submitted]
    B --> C[Scrutiny Pending]
    C --> D[Under Approval]
    D -->|Approved| E[Prepared]
    D -->|Rejected / Sent Back / On Hold| F[Returned to applicant or desk officer]
    F --> C

    E --> G[Issued]
    G --> H[Downloaded / Archived — citizen]
    G --> I{Reissue or withdraw?}
    I -->|Reissue| J[Reissue Requested → Reissued]
    I -->|Withdraw| K[Withdrawal Requested → Withdrawn]
```

**Reading guide:** This module is the bank-loan support side-branch shown dashed in the flagship end-to-end diagram (`00-end-to-end-citizen-journey.md`) — it can be requested any time after an application exists, independent of where the booking itself currently sits in Module 07/09.
