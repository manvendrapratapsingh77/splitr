# Import Pipeline Data Flow

The CSV import pipeline is the most complex component of Splitr. It processes human-entered data containing potential anomalies (ambiguous dates, missing metadata, mismatched names, percentage overflows) and stages it for review before committing to the immutable ledger.

```mermaid
sequenceDiagram
    participant User
    participant API
    participant CSV_Parser
    participant Anomaly_Detector
    participant DB
    participant FX_Service

    User->>API: Upload Expenses Export.csv
    API->>CSV_Parser: Parse file with relaxed quotes
    CSV_Parser-->>API: Array of RawRows
    
    loop For each row
        API->>CSV_Parser: Normalize data types
        API->>Anomaly_Detector: detectAnomalies(row, groupContext)
        Anomaly_Detector-->>API: Array of Anomalies (severity, action)
    end
    
    API->>DB: Insert into import_sessions (status: awaiting_review)
    API->>DB: Insert into import_anomalies
    DB-->>API: Return Session ID
    API-->>User: Import staged (total, flagged counts)

    loop User Review
        User->>API: Fetch anomalies
        API-->>User: Return pending/auto-resolved anomalies
        User->>API: Resolve Anomaly (approve/reject/custom)
        API->>DB: Update anomaly status & resolved_action
        DB-->>API: Success
        API-->>User: Row resolved
    end

    User->>API: Commit Session
    API->>DB: Verify 0 pending blocking/error anomalies
    
    loop For each imported row
        API->>FX_Service: Get rate (if non-INR)
        FX_Service-->>API: Return Rate
        API->>API: calculateSplits(total, members, payer)
        API->>DB: Insert into expenses & expense_splits
    end
    
    API->>DB: Update session status to completed
    API->>DB: Generate & insert import report
    API-->>User: Import Complete & Return Report
```

## State Machine
- **Import Session Status:** `awaiting_review` -> `completed` (or `failed`)
- **Anomaly Status:** `pending` -> `approved` | `rejected` | `auto_resolved`
- **Anomaly Severities:**
  - `info`: Auto-resolved (e.g. Comma stripped from amount).
  - `warning`: Auto-resolvable but user might want to verify (e.g. Assumed INR currency, missing dates guessed from context).
  - `error`: Blocks the row but not the session (e.g. Unknown member).
  - `blocking`: Blocks the entire session from committing (e.g. Percentage overflow).
