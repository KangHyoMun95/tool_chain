// src/common/daily-schedule.ts
// Phần dùng chung của lịch theo giờ trong ngày (hiện chỉ BẮN CÁ dùng; NỔ HŨ giữ bản riêng của nó).
// - locateDailySlot: khung hiện tại = dòng có giờ GẦN NHẤT TRƯỚC giờ hiện tại (theo TZ hệ thống, quay vòng qua nửa đêm); dòng kế sau (cũng quay vòng) là đích countdown.
//   slotDate = ngày (theo TZ) của lần xảy ra khung hiện tại: trước dòng đầu tiên của ngày thì khung hiện tại là dòng cuối của HÔM QUA nên slotDate = hôm qua.
// - withScheduleLock: một transaction + pg_advisory_xact_lock (import lịch tuần tự hóa).
import type { DataSource, EntityManager } from "typeorm";
import { appTimeZone } from "./timezone.js";

export type DailySlot = { cur: number; next: number; nextAt: number; slotDate: string; serverTime: number };

/** `times`: giờ "HH:MM:SS" đã sắp tăng dần, không rỗng. */
export async function locateDailySlot(ds: DataSource, times: readonly string[]): Promise<DailySlot> {
  const tz = appTimeZone();
  const [now]: { d: string; t: string }[] = await ds.query(
    `SELECT to_char(now() AT TIME ZONE $1, 'YYYY-MM-DD') AS d, to_char(now() AT TIME ZONE $1, 'HH24:MI:SS') AS t`, [tz]);
  let cur = -1;
  for (let i = 0; i < times.length; i++) if (times[i] <= now.t) cur = i;
  const beforeFirst = cur < 0;
  if (beforeFirst) cur = times.length - 1;
  const next = (cur + 1) % times.length;
  const curDayOffset = beforeFirst ? -1 : 0;
  const nextDayOffset = beforeFirst ? 0 : next > cur ? 0 : 1;
  const [r]: { next_at: string; slot_date: string; server_time: string }[] = await ds.query(
    `SELECT (extract(epoch FROM (($1::date + $2::int) + $3::time) AT TIME ZONE $4) * 1000)::bigint::text AS next_at,
            to_char($1::date + $5::int, 'YYYY-MM-DD') AS slot_date,
            (extract(epoch FROM now()) * 1000)::bigint::text AS server_time`,
    [now.d, nextDayOffset, times[next], tz, curDayOffset]);
  return { cur, next, nextAt: Number(r.next_at), slotDate: r.slot_date, serverTime: Number(r.server_time) };
}

export function withScheduleLock<T>(ds: DataSource, lockKey: number, fn: (m: EntityManager) => Promise<T>): Promise<T> {
  return ds.transaction(async (m) => {
    await m.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);
    return fn(m);
  });
}
