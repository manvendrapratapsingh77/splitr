import { db } from '../config/database.js';

// USD → INR rate for Goa trip (approx March 2026)
const USD_TO_INR = 84.5;

async function seedExpenses() {
  // ── 1. Fetch users & group ──────────────────────────────────────
  const users = await db.selectFrom('users').select(['id', 'display_name']).where('deleted_at', 'is', null).execute();
  const group = await db.selectFrom('groups').select(['id']).where('name', '=', 'Flatmates Group').where('deleted_at', 'is', null).executeTakeFirstOrThrow();

  const u = Object.fromEntries(users.map(u => [u.display_name.toLowerCase(), u.id])) as Record<string, string>;
  const gid = group.id;
  const createdBy = u['aisha'] || 'uuid-fallback';

  // Helper: resolve payer by fuzzy display_name
  function payer(name: string): { userId: string | null; guest: string | null } {
    if (!name || name.trim() === '') return { userId: null, guest: 'Unknown' };
    const key = name.trim().toLowerCase().split(' ')[0] || ''; // first word
    const found = Object.entries(u).find(([k]) => k.startsWith(key));
    if (found) return { userId: found[1], guest: null };
    return { userId: null, guest: name.trim() };
  }

  // Helper: split users list
  function splitUsers(raw: string): string[] {
    return raw.split(';').map(s => s.trim()).filter(Boolean);
  }

  // Helper: insert expense + splits
  async function addExpense(opts: {
    date: string;
    description: string;
    paidBy: string;
    amount: number;
    currency: string;
    splitType: 'equal' | 'unequal' | 'percentage' | 'share';
    splitWith: string[];
    notes?: string;
    isSettlement?: boolean;
    customSplits?: Record<string, number>; // name -> amount or pct or shares
    inrRate?: number;
  }) {
    const p = payer(opts.paidBy);
    const inrRate = opts.inrRate ?? (opts.currency === 'USD' ? USD_TO_INR : 1);
    const inrEquivalent = Math.round(opts.amount * inrRate * 100) / 100;

    const [expense] = await db
      .insertInto('expenses')
      .values({
        group_id: gid,
        paid_by_user_id: p.userId ?? undefined,
        paid_by_guest: p.guest ?? undefined,
        expense_date: opts.date,
        description: opts.description,
        original_amount: opts.amount.toString(),
        original_currency: opts.currency,
        inr_equivalent: inrEquivalent.toString(),
        exchange_rate: inrRate.toString(),
        split_type: opts.splitType,
        notes: opts.notes ?? null,
        is_settlement: opts.isSettlement ?? false,
        created_by: createdBy,
      })
      .returning(['id'])
      .execute();

    if (!expense) throw new Error('Failed to insert expense');
    const eid = expense.id;
    const members = opts.splitWith;
    const n = members.length;

    if (opts.splitType === 'equal') {
      const share = Math.round((inrEquivalent / n) * 100) / 100;
      for (const name of members) {
        const sp = payer(name);
        await db.insertInto('expense_splits').values({
          expense_id: eid,
          user_id: sp.userId ?? undefined,
          guest_name: sp.guest ?? undefined,
          share_inr: share.toString(),
          is_payer: sp.userId === p.userId,
        }).execute();
      }
    } else if (opts.splitType === 'unequal') {
      for (const [name, amt] of Object.entries(opts.customSplits ?? {})) {
        const sp = payer(name);
        await db.insertInto('expense_splits').values({
          expense_id: eid,
          user_id: sp.userId ?? undefined,
          guest_name: sp.guest ?? undefined,
          share_inr: amt.toString(),
          is_payer: sp.userId === p.userId,
        }).execute();
      }
    } else if (opts.splitType === 'percentage') {
      for (const [name, pct] of Object.entries(opts.customSplits ?? {})) {
        const sp = payer(name);
        const shareInr = Math.round((inrEquivalent * pct / 100) * 100) / 100;
        await db.insertInto('expense_splits').values({
          expense_id: eid,
          user_id: sp.userId ?? undefined,
          guest_name: sp.guest ?? undefined,
          share_inr: shareInr.toString(),
          share_pct: pct.toString(),
          is_payer: sp.userId === p.userId,
        }).execute();
      }
    } else if (opts.splitType === 'share') {
      const totalShares = Object.values(opts.customSplits ?? {}).reduce((a, b) => a + b, 0);
      for (const [name, shares] of Object.entries(opts.customSplits ?? {})) {
        const sp = payer(name);
        const shareInr = Math.round((inrEquivalent * shares / totalShares) * 100) / 100;
        await db.insertInto('expense_splits').values({
          expense_id: eid,
          user_id: sp.userId ?? undefined,
          guest_name: sp.guest ?? undefined,
          share_inr: shareInr.toString(),
          share_ratio: shares.toString(),
          is_payer: sp.userId === p.userId,
        }).execute();
      }
    }

    console.log(`✅ Added: ${opts.date} — ${opts.description} (${opts.currency} ${opts.amount})`);
  }

  // ── 2. Seed all expenses ────────────────────────────────────────
  const allFour = ['Aisha', 'Rohan', 'Priya', 'Meera'];

  // Feb expenses
  await addExpense({ date: '2026-02-01', description: 'February rent', paidBy: 'Aisha', amount: 48000, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-02-03', description: 'Groceries BigBasket', paidBy: 'Priya', amount: 2340, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-02-05', description: 'Wifi bill Feb', paidBy: 'Rohan', amount: 1199, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-02-08', description: 'Dinner at Marina Bites', paidBy: 'Dev', amount: 3200, currency: 'INR', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'], notes: 'Dev visiting for the weekend' });
  // row 5: duplicate of above — skipped intentionally (noted as possible duplicate)
  await addExpense({ date: '2026-02-10', description: 'Electricity Feb', paidBy: 'Aisha', amount: 1200, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-02-12', description: 'Maid salary Feb', paidBy: 'Meera', amount: 3000, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-02-14', description: 'Movie night snacks', paidBy: 'Priya', amount: 640, currency: 'INR', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya'], notes: 'Meera skipped' });
  await addExpense({ date: '2026-02-15', description: 'Cylinder refill', paidBy: 'Rohan', amount: 900, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-02-18', description: 'Groceries DMart', paidBy: 'Priya', amount: 1875, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-02-20', description: "Aisha birthday cake", paidBy: 'Rohan', amount: 1500, currency: 'INR', splitType: 'unequal', splitWith: ['Rohan', 'Priya', 'Meera'], notes: 'Aisha not charged', customSplits: { Rohan: 700, Priya: 400, Meera: 400 } });
  await addExpense({ date: '2026-02-22', description: 'House cleaning supplies', paidBy: 'Aisha', amount: 780, currency: 'INR', splitType: 'equal', splitWith: allFour, notes: "Can't remember who paid — attributed to Aisha" });
  // Row 25-02: Settlement (Rohan paid Aisha back)
  await addExpense({ date: '2026-02-25', description: 'Rohan paid Aisha back', paidBy: 'Rohan', amount: 5000, currency: 'INR', splitType: 'equal', splitWith: ['Rohan', 'Aisha'], notes: 'Settlement payment', isSettlement: true });
  await addExpense({ date: '2026-02-28', description: 'Pizza Friday', paidBy: 'Aisha', amount: 1440, currency: 'INR', splitType: 'percentage', splitWith: allFour, notes: 'Percentages may be slightly off', customSplits: { Aisha: 30, Rohan: 30, Priya: 30, Meera: 20 } });

  // March expenses
  await addExpense({ date: '2026-03-01', description: 'March rent', paidBy: 'Aisha', amount: 48000, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-03-03', description: 'Groceries BigBasket', paidBy: 'Meera', amount: 2810, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-03-05', description: 'Wifi bill Mar', paidBy: 'Rohan', amount: 1199, currency: 'INR', splitType: 'equal', splitWith: allFour });
  // Goa trip
  await addExpense({ date: '2026-03-08', description: 'Goa flights', paidBy: 'Aisha', amount: 32400, currency: 'INR', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'], notes: 'Trip starts!' });
  await addExpense({ date: '2026-03-09', description: 'Goa villa booking', paidBy: 'Dev', amount: 540, currency: 'USD', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'], notes: 'Booked on intl site', inrRate: USD_TO_INR });
  await addExpense({ date: '2026-03-10', description: 'Beach shack lunch', paidBy: 'Rohan', amount: 84, currency: 'USD', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'], inrRate: USD_TO_INR });
  await addExpense({ date: '2026-03-10', description: 'Scooter rentals', paidBy: 'Priya', amount: 3600, currency: 'INR', splitType: 'share', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'], notes: 'Rohan and Dev took the bigger ones', customSplits: { Aisha: 1, Rohan: 2, Priya: 1, Dev: 2 } });
  await addExpense({ date: '2026-03-11', description: 'Parasailing', paidBy: 'Dev', amount: 150, currency: 'USD', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev', "Dev's friend Kabir"], notes: "Kabir joined for the day", inrRate: USD_TO_INR });
  await addExpense({ date: '2026-03-11', description: 'Dinner at Thalassa', paidBy: 'Aisha', amount: 2400, currency: 'INR', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'] });
  // Row: Thalassa dinner by Rohan — marked as possible duplicate
  await addExpense({ date: '2026-03-11', description: 'Thalassa dinner (possible duplicate — check with Aisha)', paidBy: 'Rohan', amount: 2450, currency: 'INR', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'], notes: 'Aisha also logged this — hers may be the correct one' });
  // Parasailing refund (negative)
  await addExpense({ date: '2026-03-12', description: 'Parasailing refund', paidBy: 'Dev', amount: -30, currency: 'USD', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'], notes: 'One slot got cancelled', inrRate: USD_TO_INR });
  await addExpense({ date: '2026-03-14', description: 'Airport cab', paidBy: 'Rohan', amount: 1100, currency: 'INR', splitType: 'equal', splitWith: ['Aisha', 'Rohan', 'Priya', 'Dev'] });
  await addExpense({ date: '2026-03-15', description: 'Groceries DMart', paidBy: 'Priya', amount: 2105, currency: 'INR', splitType: 'equal', splitWith: allFour, notes: 'Currency not specified — defaulted to INR' });
  await addExpense({ date: '2026-03-18', description: 'Electricity Mar', paidBy: 'Aisha', amount: 1450, currency: 'INR', splitType: 'equal', splitWith: allFour });
  await addExpense({ date: '2026-03-20', description: 'Maid salary Mar', paidBy: 'Meera', amount: 3000, currency: 'INR', splitType: 'equal', splitWith: allFour });

  console.log('\n🎉 All expenses seeded successfully!');
  console.log(`Group ID: ${gid}`);
}

seedExpenses()
  .then(() => process.exit(0))
  .catch((err) => { console.error(err); process.exit(1); });
