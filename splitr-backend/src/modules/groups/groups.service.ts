import { db } from '../../config/database.js';
import { createModuleLogger } from '../../config/logger.js';
import type { CreateGroupInput, UpdateGroupInput, AddMemberInput, UpdateMemberInput } from './groups.schema.js';

const log = createModuleLogger('groups-service');

// ─── Groups CRUD ───

export async function listGroups(userId: string, page: number, limit: number) {
  const offset = (page - 1) * limit;

  const [groups, countResult] = await Promise.all([
    db
      .selectFrom('groups')
      .innerJoin('group_memberships', 'group_memberships.group_id', 'groups.id')
      .select([
        'groups.id',
        'groups.name',
        'groups.description',
        'groups.home_currency',
        'groups.created_at',
        'groups.archived_at',
      ])
      .where('group_memberships.user_id', '=', userId)
      .where('groups.deleted_at', 'is', null)
      .orderBy('groups.created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute(),

    db
      .selectFrom('groups')
      .innerJoin('group_memberships', 'group_memberships.group_id', 'groups.id')
      .select(db.fn.countAll<string>().as('count'))
      .where('group_memberships.user_id', '=', userId)
      .where('groups.deleted_at', 'is', null)
      .executeTakeFirstOrThrow(),
  ]);

  return {
    data: groups,
    total: parseInt(countResult.count, 10),
    page,
    limit,
  };
}

export async function getGroupById(groupId: string) {
  const group = await db
    .selectFrom('groups')
    .selectAll()
    .where('id', '=', groupId)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (!group) {
    const error = new Error('Group not found.');
    Object.assign(error, { statusCode: 404, code: 'GROUP_NOT_FOUND' });
    throw error;
  }

  return group;
}

export async function createGroup(input: CreateGroupInput, userId: string) {
  const group = await db.transaction().execute(async (trx) => {
    // Create the group
    const newGroup = await trx
      .insertInto('groups')
      .values({
        name: input.name,
        description: input.description ?? null,
        home_currency: input.homeCurrency,
        created_by: userId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    // Add creator as admin member
    await trx
      .insertInto('group_memberships')
      .values({
        group_id: newGroup.id,
        user_id: userId,
        role: 'admin',
        joined_at: new Date().toISOString().split('T')[0] as string,
      })
      .execute();

    // Audit log
    await trx
      .insertInto('audit_log')
      .values({
        actor_id: userId,
        entity_type: 'group',
        entity_id: newGroup.id,
        action: 'CREATE',
        metadata: { name: newGroup.name } as Record<string, unknown>,
      })
      .execute();

    return newGroup;
  });

  log.info({ groupId: group.id, userId }, 'Group created');
  return group;
}

export async function updateGroup(groupId: string, input: UpdateGroupInput, userId: string) {
  const existing = await getGroupById(groupId);

  const updateData: Record<string, unknown> = { updated_at: new Date() };
  if (input.name !== undefined) updateData['name'] = input.name;
  if (input.description !== undefined) updateData['description'] = input.description;
  if (input.homeCurrency !== undefined) updateData['home_currency'] = input.homeCurrency;
  if (input.archivedAt !== undefined) updateData['archived_at'] = input.archivedAt;

  const updated = await db
    .updateTable('groups')
    .set(updateData)
    .where('id', '=', groupId)
    .where('deleted_at', 'is', null)
    .returningAll()
    .executeTakeFirstOrThrow();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: userId,
      entity_type: 'group',
      entity_id: groupId,
      action: 'UPDATE',
      diff: { before: existing, after: updated } as Record<string, unknown>,
    })
    .execute();

  log.info({ groupId, userId }, 'Group updated');
  return updated;
}

export async function deleteGroup(groupId: string, userId: string) {
  await getGroupById(groupId);

  await db
    .updateTable('groups')
    .set({ deleted_at: new Date(), updated_at: new Date() })
    .where('id', '=', groupId)
    .execute();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: userId,
      entity_type: 'group',
      entity_id: groupId,
      action: 'DELETE',
    })
    .execute();

  log.info({ groupId, userId }, 'Group soft-deleted');
}

// ─── Members ───

export async function listMembers(groupId: string) {
  const members = await db
    .selectFrom('group_memberships')
    .innerJoin('users', 'users.id', 'group_memberships.user_id')
    .select([
      'group_memberships.id as membership_id',
      'users.id as id',
      'users.email',
      'users.display_name',
      'users.avatar_url',
      'group_memberships.role',
      'group_memberships.joined_at',
      'group_memberships.left_at',
      'group_memberships.created_at',
    ])
    .where('group_memberships.group_id', '=', groupId)
    .orderBy('group_memberships.joined_at', 'asc')
    .execute();

  return members;
}

export async function addMember(groupId: string, input: AddMemberInput, invitedBy: string) {
  // Find user by email
  const user = await db
    .selectFrom('users')
    .select(['id', 'email', 'display_name'])
    .where('email', '=', input.email)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (!user) {
    const error = new Error('User not found with this email.');
    Object.assign(error, { statusCode: 404, code: 'USER_NOT_FOUND' });
    throw error;
  }

  // Check if already an active member
  const existingMembership = await db
    .selectFrom('group_memberships')
    .select('id')
    .where('group_id', '=', groupId)
    .where('user_id', '=', user.id)
    .where((eb) =>
      eb.or([eb('left_at', 'is', null), eb('left_at', '>=', new Date().toISOString().split('T')[0] as string)])
    )
    .executeTakeFirst();

  if (existingMembership) {
    const error = new Error('User is already an active member of this group.');
    Object.assign(error, { statusCode: 409, code: 'ALREADY_MEMBER' });
    throw error;
  }

  const membership = await db
    .insertInto('group_memberships')
    .values({
      group_id: groupId,
      user_id: user.id,
      role: input.role,
      joined_at: input.joinedAt,
      invited_by: invitedBy,
    })
    .returning(['id', 'group_id', 'user_id', 'role', 'joined_at', 'left_at', 'created_at'])
    .executeTakeFirstOrThrow();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: invitedBy,
      entity_type: 'group_membership',
      entity_id: membership.id,
      action: 'CREATE',
      metadata: { groupId, userId: user.id, joinedAt: input.joinedAt } as Record<string, unknown>,
    })
    .execute();

  log.info({ groupId, userId: user.id }, 'Member added to group');
  return { ...membership, email: user.email, display_name: user.display_name };
}

export async function updateMember(
  groupId: string,
  targetUserId: string,
  input: UpdateMemberInput,
  actorId: string
) {
  const membership = await db
    .selectFrom('group_memberships')
    .selectAll()
    .where('group_id', '=', groupId)
    .where('user_id', '=', targetUserId)
    .where('left_at', 'is', null)
    .executeTakeFirst();

  if (!membership) {
    const error = new Error('Active membership not found.');
    Object.assign(error, { statusCode: 404, code: 'MEMBERSHIP_NOT_FOUND' });
    throw error;
  }

  const updateData: Record<string, unknown> = {};
  if (input.leftAt !== undefined) updateData['left_at'] = input.leftAt;
  if (input.role !== undefined) updateData['role'] = input.role;

  if (Object.keys(updateData).length === 0) {
    return membership;
  }

  const updated = await db
    .updateTable('group_memberships')
    .set(updateData)
    .where('id', '=', membership.id)
    .returningAll()
    .executeTakeFirstOrThrow();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: actorId,
      entity_type: 'group_membership',
      entity_id: membership.id,
      action: 'UPDATE',
      diff: { before: membership, after: updated } as Record<string, unknown>,
    })
    .execute();

  log.info({ groupId, userId: targetUserId }, 'Membership updated');
  return updated;
}

export async function removeMember(groupId: string, targetUserId: string, actorId: string) {
  const today = new Date().toISOString().split('T')[0] as string;
  return updateMember(groupId, targetUserId, { leftAt: today }, actorId);
}

/**
 * Get active members for a group on a specific date.
 * Used by expense creation and import pipeline.
 * Inclusive boundaries: joined_at <= date AND (left_at IS NULL OR left_at >= date)
 */
export async function getActiveMembersOnDate(groupId: string, date: string) {
  return db
    .selectFrom('group_memberships')
    .innerJoin('users', 'users.id', 'group_memberships.user_id')
    .select([
      'users.id',
      'users.email',
      'users.display_name',
      'group_memberships.joined_at',
      'group_memberships.left_at',
    ])
    .where('group_memberships.group_id', '=', groupId)
    .where('group_memberships.joined_at', '<=', date)
    .where((eb) =>
      eb.or([
        eb('group_memberships.left_at', 'is', null),
        eb('group_memberships.left_at', '>=', date),
      ])
    )
    .execute();
}
