import { createHash, randomBytes, randomInt } from "node:crypto";
import type { Sql, TransactionSql } from "postgres";
import { MAX_MEMBERS, type DayTotals, type GroupView } from "@/core/groups";
import { database } from "./db";
import { ApiError } from "./http";

/** What the new member's browser has to remember. */
export interface Joined {
  token: string;
  memberId: string;
  group: string;
}

/** No letters or digits that look alike. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createGroup(input: { group: string; name: string }): Promise<Joined> {
  const sql = await database();
  return sql.begin(async (tx) => {
    const [group] = await tx`insert into groups (name, code) values (${input.group}, ${newCode()}) returning id`;
    return addMember(tx, group.id, input.group, input.name, true);
  });
}

export async function joinGroup(input: { code: string; name: string }): Promise<Joined> {
  const sql = await database();
  return sql.begin(async (tx) => {
    // The lock makes people who join at the same moment take turns, so the checks below hold.
    const [group] = await tx`select id, name from groups where code = ${input.code} for update`;
    if (!group) throw new ApiError(404, "No group has this code. Check it, or ask for a new invite.");
    const members = await tx`select lower(name) = lower(${input.name}) as same from group_members where group_id = ${group.id}`;
    if (members.length >= MAX_MEMBERS) throw new ApiError(409, `This group is full. It can hold ${MAX_MEMBERS} people.`);
    if (members.some((m) => m.same)) throw new ApiError(409, "Someone in this group already has that name. Pick another.");
    return addMember(tx, group.id, group.name, input.name, false);
  });
}

async function addMember(tx: TransactionSql, groupId: string, group: string, name: string, owner: boolean): Promise<Joined> {
  const token = randomBytes(32).toString("base64url");
  const [member] = await tx`
    insert into group_members (group_id, name, token_hash, owner)
    values (${groupId}, ${name}, ${hash(token)}, ${owner}) returning id`;
  return { token, memberId: member.id, group };
}

async function memberOf(sql: Sql | TransactionSql, token: string): Promise<{ id: string; groupId: string; owner: boolean }> {
  const [member] = await sql`select id, group_id, owner from group_members where token_hash = ${hash(token)}`;
  if (!member) throw new ApiError(401, "You are no longer in this group.");
  return { id: member.id, groupId: member.group_id, owner: member.owner };
}

export async function readGroup(token: string): Promise<GroupView> {
  const sql = await database();
  const me = await memberOf(sql, token);
  const [[group], members, days] = await Promise.all([
    sql`select name, code from groups where id = ${me.groupId}`,
    sql`select id, name, owner from group_members where group_id = ${me.groupId} order by joined_at`,
    sql`
      select d.member_id, d.day::text as date, d.planned, d.kept, d.focus, d.habits
      from group_days d join group_members m on m.id = d.member_id
      where m.group_id = ${me.groupId} order by d.day`,
  ]);
  if (!group) throw new ApiError(401, "You are no longer in this group.");
  return {
    name: group.name,
    code: group.code,
    me: me.id,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      owner: m.owner,
      days: days
        .filter((d) => d.member_id === m.id)
        .map(({ date, planned, kept, focus, habits }) => ({ date, planned, kept, focus, habits })),
    })),
  };
}

/** Replaces the member's totals, so older days than the ones sent are not kept. */
export async function saveDays(token: string, days: DayTotals[]): Promise<void> {
  const sql = await database();
  const me = await memberOf(sql, token);
  const rows = days.map((d) => ({ member_id: me.id, day: d.date, planned: d.planned, kept: d.kept, focus: d.focus, habits: d.habits }));
  await sql.begin(async (tx) => {
    // Locks the member, so two open tabs cannot save over each other halfway.
    const [still] = await tx`select id from group_members where id = ${me.id} for update`;
    if (!still) throw new ApiError(401, "You are no longer in this group.");
    await tx`delete from group_days where member_id = ${me.id}`;
    await tx`insert into group_days ${tx(rows, "member_id", "day", "planned", "kept", "focus", "habits")}`;
  });
}

export async function leaveGroup(token: string): Promise<void> {
  const sql = await database();
  await sql.begin(async (tx) => {
    const me = await memberOf(tx, token);
    await tx`select id from groups where id = ${me.groupId} for update`;
    await tx`delete from group_members where id = ${me.id}`;
    const [next] = await tx`
      select id from group_members where group_id = ${me.groupId} order by owner desc, joined_at limit 1`;
    if (next) await tx`update group_members set owner = true where id = ${next.id}`;
    else await tx`delete from groups where id = ${me.groupId}`;
  });
}

/** The invite code changes too, or the removed person could come straight back. */
export async function removeMember(token: string, memberId: string): Promise<void> {
  const sql = await database();
  await sql.begin(async (tx) => {
    const me = await memberOf(tx, token);
    if (!me.owner) throw new ApiError(403, "Only the person who runs the group can remove people.");
    if (memberId === me.id) throw new ApiError(400, "To go yourself, leave the group.");
    const gone = await tx`
      delete from group_members where group_id = ${me.groupId} and id::text = ${memberId} returning id`;
    if (gone.length === 0) throw new ApiError(404, "This person has already left.");
    await tx`update groups set code = ${newCode()} where id = ${me.groupId}`;
  });
}
