import bcrypt from 'bcrypt';
import { db } from '../config/database.js';

const SALT_ROUNDS = 12;

async function seed() {
  console.log('Seeding flatmates...');

  const membersInfo = [
    { email: 'aisha@test.com', displayName: 'Aisha', joinedAt: '2026-02-01', leftAt: null },
    { email: 'rohan@test.com', displayName: 'Rohan', joinedAt: '2026-02-01', leftAt: null },
    { email: 'priya@test.com', displayName: 'Priya', joinedAt: '2026-02-01', leftAt: null },
    { email: 'meera@test.com', displayName: 'Meera', joinedAt: '2026-02-01', leftAt: '2026-03-31' },
    { email: 'dev@test.com', displayName: 'Dev', joinedAt: '2026-02-01', leftAt: null },
    { email: 'sam@test.com', displayName: 'Sam', joinedAt: '2026-04-08', leftAt: null },
  ];

  const passwordHash = await bcrypt.hash('password123', SALT_ROUNDS);

  // 1. Create or get users
  const userMap = new Map<string, string>(); // displayName -> userId

  for (const m of membersInfo) {
    let user = await db
      .selectFrom('users')
      .select(['id'])
      .where('email', '=', m.email)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (!user) {
      user = await db
        .insertInto('users')
        .values({
          email: m.email,
          display_name: m.displayName,
          password_hash: passwordHash,
        })
        .returning(['id'])
        .executeTakeFirstOrThrow();
      console.log(`Created user ${m.displayName}`);
    } else {
      console.log(`User ${m.displayName} already exists`);
    }
    userMap.set(m.displayName, user.id);
  }

  // 2. Create Flatmates Group
  const aishaId = userMap.get('Aisha')!;
  let group = await db
    .selectFrom('groups')
    .select(['id'])
    .where('name', '=', 'Flatmates Group')
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (!group) {
    group = await db
      .insertInto('groups')
      .values({
        name: 'Flatmates Group',
        description: 'Our shared flat expenses ledger since February 2026',
        home_currency: 'INR',
        created_by: aishaId,
      })
      .returning(['id'])
      .executeTakeFirstOrThrow();
    console.log('Created Flatmates Group');
  } else {
    console.log('Flatmates Group already exists');
  }

  // 3. Setup memberships with correct time bounds
  for (const m of membersInfo) {
    const userId = userMap.get(m.displayName)!;
    const existingMembership = await db
      .selectFrom('group_memberships')
      .select('id')
      .where('group_id', '=', group.id)
      .where('user_id', '=', userId)
      .executeTakeFirst();

    if (!existingMembership) {
      await db
        .insertInto('group_memberships')
        .values({
          group_id: group.id,
          user_id: userId,
          joined_at: m.joinedAt,
          left_at: m.leftAt,
          role: m.displayName === 'Aisha' ? 'admin' : 'member',
        })
        .execute();
      console.log(`Added ${m.displayName} to Flatmates Group (Joined: ${m.joinedAt}, Left: ${m.leftAt ?? 'never'})`);
    } else {
      // Update in case left_at or joined_at changed
      await db
        .updateTable('group_memberships')
        .set({
          joined_at: m.joinedAt,
          left_at: m.leftAt,
        })
        .where('id', '=', existingMembership.id)
        .execute();
      console.log(`Updated membership for ${m.displayName}`);
    }
  }

  console.log('Flatmates seeded successfully!');
  console.log(`Group ID: ${group.id}`);
  console.log('Aisha login email: aisha@test.com / password123');
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
