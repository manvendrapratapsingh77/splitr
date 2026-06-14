import { db } from '../config/database.js';

async function main() {
  try {
    const groupId = 'c5227f22-05ed-414e-b425-814705b14c4b';
    const adminUserId = 'fc147581-a8f4-4b77-858a-5a81478b734b'; // admin@example.com

    // Check if membership already exists
    const existing = await db
      .selectFrom('group_memberships')
      .selectAll()
      .where('group_id', '=', groupId)
      .where('user_id', '=', adminUserId)
      .executeTakeFirst();

    if (!existing) {
      await db
        .insertInto('group_memberships')
        .values({
          group_id: groupId,
          user_id: adminUserId,
          role: 'admin',
          joined_at: '2026-02-01',
        })
        .execute();
      console.log('Added admin@example.com to group c5227f22-05ed-414e-b425-814705b14c4b');
    } else {
      console.log('admin@example.com is already a member of the group');
    }

    const members = await db
      .selectFrom('group_memberships')
      .innerJoin('users', 'users.id', 'group_memberships.user_id')
      .select([
        'group_memberships.id as membership_id',
        'users.id as id',
        'users.email',
        'users.display_name',
        'group_memberships.role',
      ])
      .where('group_memberships.group_id', '=', groupId)
      .execute();
      
    console.log('\nGroup Members:');
    console.log(JSON.stringify(members, null, 2));

  } catch (err) {
    console.error('Query failed:', err);
  } finally {
    await db.destroy();
  }
}

main();
