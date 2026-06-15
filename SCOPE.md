# SCOPE.md

## Database Schema

The database was designed using a relational model in PostgreSQL with the following core tables:

1. **`users`**: Stores authenticated users (`id`, `email`, `display_name`, `password_hash`).
2. **`groups`**: Represents a household or a trip (`id`, `name`, `home_currency`).
3. **`expenses`**: The core ledger of all transactions (`id`, `group_id`, `paid_by_user_id`, `paid_by_guest`, `original_amount`, `original_currency`, `inr_equivalent`, `split_type`, `is_settlement`).
4. **`expense_splits`**: Normalizes the splits so an expense can be divided among any number of people (`expense_id`, `user_id`, `guest_name`, `share_inr`, `share_pct`, `share_ratio`).
5. **`settlements`**: Records when users pay each other back (`paid_by`, `paid_to`, `amount_inr`).
6. **`import_sessions` & `import_anomalies`**: Tracking tables for CSV ingestion to safely handle bad data.

## Anomaly Log & Data Handling

During the ingestion of the provided CSV data, several anomalies and edge cases were identified and systematically handled:

1. **Unregistered Users (Guests):**
   - *Problem:* Some rows had expenses paid by or split with people who don't have accounts (e.g., "Dev", "Dev's friend Kabir").
   - *Handling:* Instead of forcing fake accounts in the `users` table, the schema was designed with `paid_by_guest` and `guest_name` columns to attribute debts to untracked external individuals seamlessly.
   
2. **Multi-Currency (USD to INR):**
   - *Problem:* The Goa trip had expenses in USD, but the group settles in INR.
   - *Handling:* Added `original_currency` and `exchange_rate` columns. All expenses are converted to a single `inr_equivalent` at the time of creation to ensure the math always balances out.

3. **Complex Split Types:**
   - *Problem:* The CSV didn't just divide by `n`. Some were percentages (Pizza Friday), exact amounts (Aisha's birthday cake), and share ratios (Scooter rentals).
   - *Handling:* Implemented a polymorphic `split_type` enum (`equal`, `unequal`, `percentage`, `share`) and created custom parsing logic to dynamically distribute the `inr_equivalent` across the `expense_splits` table.

4. **Duplicates:**
   - *Problem:* There were rows with identical amounts, dates, and payers (e.g., Marina bites dinner) or slightly differing amounts (Thalassa dinner).
   - *Handling:* Created an anomaly detection pipeline that flags rows if the date, payer, and amount are within a 5% similarity threshold, routing them to an `import_anomalies` table for manual review instead of polluting the ledger.
