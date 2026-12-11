// ============================================================================
// ĐỒNG BỘ DỮ LIỆU QUA SUPABASE (khách ở máy này – admin ở máy khác đều thấy nhau)
//
// Mỗi bản ghi (1 khách, 1 đơn, 1 vé...) là 1 dòng trong bảng public.app_records.
// - Khi dữ liệu trên máy đổi: chỉ gửi lên những dòng thật sự đổi (không ghi đè cả cơ sở dữ liệu,
//   nên admin duyệt thẻ không làm mất tài khoản / đơn hàng mà máy khác vừa tạo).
// - Lấy về: mỗi 3 giây hỏi máy chủ "có dòng nào mới đổi không", và nghe Realtime để cập nhật ngay.
// - Chưa tạo bảng / mất mạng: web vẫn chạy bằng dữ liệu lưu tạm trên máy (localStorage).
// Cần chạy file supabase/app_records.sql một lần trong SQL Editor của Supabase.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://ysfqnqclvqhrafkelcwg.supabase.co';
const SUPABASE_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_mSnBu1EhJ1wQbEwaI8rcFg_DoRlBxT7';

const TABLE = 'app_records';
const POLL_MS = 3000;
const OVERLAP_MS = 5000; // hỏi lùi 5 giây để không sót dòng ghi cùng lúc
const PAGE = 1000;
const CHUNK_BYTES = 700 * 1024;

// Các bảng được đồng bộ. chat_messages (lịch sử chatbot) chỉ lưu trên từng máy.
export const SYNCED_TABLES = [
  'users',
  'metro_lines',
  'stations',
  'line_stations',
  'ticket_types',
  'promotions',
  'orders',
  'tickets',
  'payments',
  'support_requests'
];

const rowIdOf = (tbl, item) =>
  tbl === 'line_stations' ? `${item.lineId}-${item.stationId}` : String(item.id);

const byId = (a, b) => Number(a.id) - Number(b.id) || String(a.id).localeCompare(String(b.id));
const newestFirst = (a, b) =>
  String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || Number(b.id) - Number(a.id);
const SORTERS = {
  line_stations: (a, b) => a.lineId - b.lineId || a.order - b.order,
  orders: newestFirst,
  tickets: newestFirst,
  payments: newestFirst,
  support_requests: newestFirst
};
const sortTable = (tbl, list) => list.sort(SORTERS[tbl] || byId);

// Chuỗi so sánh không phụ thuộc thứ tự khóa (jsonb của Postgres sắp xếp lại khóa).
// Ghi nhớ theo object vì dữ liệu được cập nhật kiểu bất biến (object cũ không bị sửa).
const stableCache = new WeakMap();
export function stable(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v !== 'object') return JSON.stringify(v);
  const hit = stableCache.get(v);
  if (hit !== undefined) return hit;
  const s = Array.isArray(v)
    ? `[${v.map(stable).join(',')}]`
    : `{${Object.keys(v)
        .filter((k) => v[k] !== undefined)
        .sort()
        .map((k) => `${JSON.stringify(k)}:${stable(v[k])}`)
        .join(',')}}`;
  stableCache.set(v, s);
  return s;
}

let sharedClient;
const getClient = () => {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  if (!sharedClient) {
    sharedClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, storageKey: 'sb-metro-quy-cong-sync' }
    });
  }
  return sharedClient;
};

async function fetchSince(client, sinceIso) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    let q = client.from(TABLE).select('tbl,id,data,deleted,updated_at');
    if (sinceIso) q = q.gt('updated_at', sinceIso);
    const { data, error } = await q
      .order('updated_at', { ascending: true })
      .order('tbl', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < PAGE) return out;
  }
}

const maxUpdated = (cursor, rows) =>
  rows.reduce((m, r) => (!m || Date.parse(r.updated_at) > Date.parse(m) ? r.updated_at : m), cursor);

// Dòng nào trên máy khác snapshot lần đồng bộ trước => cần gửi lên
function diffRows(db, snap) {
  const out = [];
  const seen = new Set();
  for (const tbl of SYNCED_TABLES) {
    for (const item of db[tbl] || []) {
      const id = rowIdOf(tbl, item);
      const key = `${tbl}:${id}`;
      seen.add(key);
      const s = stable(item);
      if (snap.get(key) !== s) out.push({ key, s, row: { tbl, id, data: item, deleted: false } });
    }
  }
  for (const key of snap.keys()) {
    if (seen.has(key)) continue;
    const i = key.indexOf(':');
    out.push({ key, s: null, row: { tbl: key.slice(0, i), id: key.slice(i + 1), data: null, deleted: true } });
  }
  return out;
}

function chunk(items) {
  const chunks = [];
  let cur = [];
  let size = 0;
  for (const it of items) {
    const len = (it.s || '').length + 100;
    if (cur.length && size + len > CHUNK_BYTES) {
      chunks.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(it);
    size += len;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

// Dòng nào từ máy chủ thực sự mới => áp vào dữ liệu trên máy (cập nhật snapshot ngay tại đây,
// để hàm setDb bên dưới là hàm thuần, chạy 2 lần trong StrictMode cũng không sao)
function collectRemoteChanges(rows, snap) {
  const changes = {};
  for (const r of rows) {
    if (!SYNCED_TABLES.includes(r.tbl)) continue;
    const key = `${r.tbl}:${r.id}`;
    if (r.deleted || r.data == null) {
      if (!snap.has(key)) continue;
      snap.delete(key);
      (changes[r.tbl] ||= new Map()).set(r.id, null);
    } else {
      const s = stable(r.data);
      if (snap.get(key) === s) continue;
      snap.set(key, s);
      (changes[r.tbl] ||= new Map()).set(r.id, r.data);
    }
  }
  return changes;
}

function applyChanges(prev, changes) {
  const next = { ...prev };
  for (const [tbl, map] of Object.entries(changes)) {
    const list = (prev[tbl] || []).filter((item) => !map.has(rowIdOf(tbl, item)));
    for (const data of map.values()) if (data) list.push(data);
    next[tbl] = sortTable(tbl, list);
  }
  return next;
}

// Lần tải đầu: lấy dữ liệu máy chủ, NHƯNG giữ lại bản ghi chỉ có trên máy này
// (vd. khách đăng ký lúc đang mất kết nối / lúc web chưa tải xong) để gửi lên, không xóa mất.
// Bản ghi máy chủ đã có (hoặc đã bị xóa trên máy chủ) thì theo máy chủ.
function mergeInitial(prev, rows, serverKeys) {
  const next = { ...prev };
  for (const tbl of SYNCED_TABLES) {
    const localOnly = (prev[tbl] || []).filter((item) => !serverKeys.has(`${tbl}:${rowIdOf(tbl, item)}`));
    next[tbl] = localOnly;
  }
  for (const r of rows) if (next[r.tbl]) next[r.tbl].push(r.data);
  for (const tbl of SYNCED_TABLES) sortTable(tbl, next[tbl]);
  return next;
}

function createEngine({ getDb, setDb, setStatus, setError }) {
  const client = getClient();
  const snap = new Map();
  let gen = 0;
  let ready = false;
  let cursor = null;
  let pulling = false;
  let pullAgain = false;
  let pushing = false;
  let pushAgain = false;
  // Vừa áp dữ liệu từ máy chủ mà giao diện chưa vẽ lại: chưa được gửi lên
  // (tránh hiểu nhầm bản ghi mới về là "bị xóa trên máy này")
  let awaitingCommit = false;
  const timers = new Set();
  let poll = null;
  let channel = null;

  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  const fail = (e) => {
    const msg = e?.message || String(e);
    console.warn('[Metro sync]', msg);
    setStatus('offline');
    setError(msg);
  };
  const ok = () => {
    setStatus('online');
    setError('');
  };

  async function push(myGen) {
    if (!ready || myGen !== gen) return;
    if (pushing) {
      pushAgain = true;
      return;
    }
    if (awaitingCommit) {
      later(() => push(myGen), 100);
      return;
    }
    pushing = true;
    try {
      const pending = diffRows(getDb(), snap);
      for (const part of chunk(pending)) {
        const { error } = await client.from(TABLE).upsert(
          part.map((p) => p.row),
          { onConflict: 'tbl,id' }
        );
        if (error) throw new Error(error.message);
        for (const p of part) (p.s == null ? snap.delete(p.key) : snap.set(p.key, p.s));
      }
      if (pending.length) ok();
    } catch (e) {
      fail(e);
      later(() => push(myGen), 5000);
    } finally {
      pushing = false;
      if (pushAgain && myGen === gen) {
        pushAgain = false;
        later(() => push(myGen), 50);
      }
    }
  }

  async function pull(myGen) {
    if (!ready || myGen !== gen) return;
    if (pulling) {
      pullAgain = true;
      return;
    }
    pulling = true;
    try {
      const since = cursor ? new Date(Date.parse(cursor) - OVERLAP_MS).toISOString() : null;
      const rows = await fetchSince(client, since);
      if (myGen !== gen) return;
      cursor = maxUpdated(cursor, rows);
      const changes = collectRemoteChanges(rows, snap);
      if (Object.keys(changes).length) {
        awaitingCommit = true;
        setDb((prev) => applyChanges(prev, changes));
      }
      ok();
    } catch (e) {
      fail(e);
    } finally {
      pulling = false;
      if (pullAgain && myGen === gen) {
        pullAgain = false;
        later(() => pull(myGen), 50);
      }
    }
  }

  async function initialLoad(myGen) {
    try {
      const rows = await fetchSince(client, null);
      if (myGen !== gen) return;
      const live = rows.filter((r) => !r.deleted && r.data != null && SYNCED_TABLES.includes(r.tbl));
      const serverKeys = new Set(rows.map((r) => `${r.tbl}:${r.id}`)); // gồm cả bản ghi đã xóa
      cursor = maxUpdated(null, rows);
      snap.clear();
      for (const r of live) snap.set(`${r.tbl}:${r.id}`, stable(r.data));
      ready = true;
      // Máy chủ trống thì toàn bộ dữ liệu trên máy này được gửi lên làm dữ liệu gốc;
      // ngược lại chỉ những bản ghi máy chủ chưa từng có mới được gửi lên.
      awaitingCommit = true;
      setDb((prev) => mergeInitial(prev, live, serverKeys));
      ok();
    } catch (e) {
      if (myGen !== gen) return;
      fail(e);
      later(() => initialLoad(myGen), 10000);
    }
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') pull(gen);
  };

  return {
    start() {
      gen += 1;
      const myGen = gen;
      if (!client) {
        setStatus('offline');
        setError('Chưa cấu hình Supabase.');
        return;
      }
      setStatus('loading');
      initialLoad(myGen);
      poll = setInterval(() => {
        if (typeof document === 'undefined' || document.visibilityState !== 'hidden') pull(myGen);
      }, POLL_MS);
      document.addEventListener('visibilitychange', onVisible);
      try {
        channel = client
          .channel(`app-records-${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, () =>
            later(() => pull(myGen), 150)
          )
          .subscribe();
      } catch (e) {
        channel = null; // Realtime chưa bật thì vẫn còn hỏi định kỳ 3 giây
      }
    },
    stop() {
      gen += 1;
      ready = false;
      clearInterval(poll);
      timers.forEach(clearTimeout);
      timers.clear();
      document.removeEventListener('visibilitychange', onVisible);
      if (channel) {
        try {
          client.removeChannel(channel);
        } catch (e) {
          // bỏ qua
        }
        channel = null;
      }
    },
    localChanged() {
      awaitingCommit = false;
      if (!ready) return;
      const myGen = gen;
      later(() => push(myGen), 250);
    }
  };
}

// status: 'loading' (đang tải lần đầu) | 'online' (đã đồng bộ) | 'offline' (chỉ lưu trên máy này)
export function useCloudSync(db, setDb) {
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const dbRef = useRef(db);
  dbRef.current = db;
  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = createEngine({ getDb: () => dbRef.current, setDb, setStatus, setError });
  }

  useEffect(() => {
    const engine = engineRef.current;
    engine.start();
    return () => engine.stop();
  }, []);

  useEffect(() => {
    engineRef.current.localChanged();
  }, [db]);

  return { status, error };
}
