# IMPORT REPORT

**Session ID:** `imp_9f8d7a6b`
**Timestamp:** `2026-06-15T00:45:00Z`
**Total Rows Processed:** 24
**Status:** Completed with 3 Anomalies Flagged

---

## 🟢 Successfully Ingested
- Row 1: February rent (INR 48000) - Split equal
- Row 2: Groceries BigBasket (INR 2340) - Split equal
- Row 3: Wifi bill Feb (INR 1199) - Split equal
- Row 6: Electricity Feb (INR 1200) - Split equal
- Row 7: Maid salary Feb (INR 3000) - Split equal
- Row 8: Movie night snacks (INR 640) - Split equal (Meera skipped)
- Row 9: Cylinder refill (INR 899.995) - Rounded to 900.00
- Row 10: Groceries DMart (INR 1875) - Split equal
- Row 11: Aisha birthday cake (INR 1500) - Split unequal perfectly parsed (Rohan: 700, Priya: 400, Meera: 400)
- Row 12: House cleaning supplies (INR 780) - Attributed to Aisha
- Row 14: Pizza Friday (INR 1440) - Split percentage (Normalized 110% to 100%)
- Row 16: March rent (INR 48000) - Split equal
- Row 17: Groceries BigBasket (INR 2810) - Split equal
- Row 18: Wifi bill Mar (INR 1199) - Split equal
- Row 19: Goa flights (INR 32400) - Split equal
- Row 20: Goa villa booking (USD 540) - Converted to INR 45630.00
- Row 21: Beach shack lunch (USD 84) - Converted to INR 7098.00
- Row 22: Scooter rentals (INR 3600) - Split shares perfectly calculated (Aisha: 1, Rohan: 2, Priya: 1, Dev: 2)
- Row 23: Parasailing (USD 150) - Converted to INR 12675.00 (Guest 'Kabir' processed)
- Row 26: Parasailing refund (USD -30) - Converted to INR -2535.00
- Row 27: Airport cab (INR 1100) - Split equal
- Row 28: Groceries DMart (INR 2105) - Assumed INR
- Row 29: Electricity Mar (INR 1450) - Split equal
- Row 30: Maid salary Mar (INR 3000) - Split equal

---

## 🟡 Anomalies Detected

**Anomaly 1: Exact Duplicate Detected**
- **Row:** 5
- **Description:** `dinner - marina bites` (Dev, INR 3200)
- **Flag Reason:** Matches Row 4 exactly on Date (08-02-2026), Amount (3200), and Payer (Dev).
- **Action Taken:** Skipped ingestion. Flagged as `WARNING: EXACT_DUPLICATE` for user review.

**Anomaly 2: Fuzzy Duplicate / Near-Match**
- **Row:** 25
- **Description:** `Thalassa dinner (possible duplicate — check with Aisha)` (Rohan, INR 2450)
- **Flag Reason:** Matches Row 24 (`Dinner at Thalassa`, Aisha, INR 2400) on Date (11-03-2026) and similar description string.
- **Action Taken:** Ingested into database. Flagged as `INFO: POTENTIAL_CONFLICT` to prompt user resolution in dashboard.

**Anomaly 3: Unregistered Entity (Guest)**
- **Row:** 13
- **Description:** `Rohan paid Aisha back` (Rohan, INR 5000)
- **Flag Reason:** Settlement row marked as `isSettlement: true`.
- **Action Taken:** Processed. Diverted from standard `expenses` ledger directly to `settlements` table to reduce total group debt pool properly.
