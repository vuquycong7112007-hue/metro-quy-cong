// Lớp kết nối backend (Supabase). Nếu chưa cấu hình biến môi trường,
// REMOTE = false và web tự dùng localStorage như trước.
import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL || 'https://ysfqnqclvqhrafkelcwg.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_mSnBu1EhJ1wQbEwaI8rcFg_DoRlBxT7';

export const REMOTE = Boolean(URL && KEY);

const clients = {};
// Mỗi trang (khách / admin) có phiên đăng nhập riêng, nên mỗi trang một storageKey.
export const getClient = (mode) => {
  if (!REMOTE) return null;
  if (!clients[mode]) {
    clients[mode] = createClient(URL, KEY, {
      auth: { storageKey: `sb-metro-quy-cong-${mode}`, persistSession: true, autoRefreshToken: true }
    });
  }
  return clients[mode];
};

// So sánh dữ liệu không phụ thuộc thứ tự khóa (jsonb của Postgres sắp xếp lại khóa).
export const stable = (v) => {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v === undefined ? null : v);
};

const check = ({ error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
};

export const fetchProfile = async (sb, userId) => {
  // Cột phone / locked chỉ có sau khi chạy supabase/migration_customers.sql; chưa có thì dùng cột cơ bản.
  let res = await sb.from('profiles').select('id,name,email,role,phone,locked').eq('id', userId).maybeSingle();
  if (res.error) res = await sb.from('profiles').select('id,name,email,role').eq('id', userId).maybeSingle();
  if (res.error) throw new Error(res.error.message);
  return res.data;
};

// Khách tự sửa họ tên / số điện thoại của mình.
export const updateProfile = async (sb, userId, { name, phone }) => {
  const { error } = await sb.from('profiles').update({ name, phone }).eq('id', userId);
  if (error) {
    throw new Error(
      /phone|column|permission/i.test(error.message)
        ? 'Chưa bật tính năng này trên máy chủ (cần chạy file supabase/migration_customers.sql).'
        : error.message
    );
  }
};

// Đổi mật khẩu: xác nhận mật khẩu cũ rồi mới đặt mật khẩu mới.
export const changePassword = async (sb, email, oldPassword, newPassword) => {
  const chk = await sb.auth.signInWithPassword({ email, password: oldPassword });
  if (chk.error) throw new Error('Mật khẩu hiện tại không đúng.');
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
};

// Admin: danh sách khách hàng.
export const loadCustomers = async (sb) => {
  let res = await sb.from('profiles').select('id,name,email,phone,locked,created_at').eq('role', 'customer').order('created_at', { ascending: false });
  if (res.error) res = await sb.from('profiles').select('id,name,email,created_at').eq('role', 'customer').order('created_at', { ascending: false });
  if (res.error) throw new Error(res.error.message);
  return (res.data || []).map((r) => ({ phone: '', locked: false, ...r }));
};

// Admin: khóa / mở khóa khách.
export const setCustomerLocked = async (sb, id, locked) => {
  const { error } = await sb.rpc('admin_set_locked', { target: id, v: locked });
  if (error) {
    throw new Error(
      /admin_set_locked|function/i.test(error.message)
        ? 'Chưa bật tính năng này trên máy chủ (cần chạy file supabase/migration_customers.sql).'
        : error.message
    );
  }
};

// Tải toàn bộ dữ liệu mà người dùng hiện tại được phép xem (RLS lọc phía server).
export const loadAll = async (sb, user) => {
  const [st, pr, se, od, sp] = await Promise.all([
    sb.from('stations').select('id,position,data').order('position'),
    sb.from('promo_codes').select('code,position,data').order('position'),
    sb.from('settings').select('key,value'),
    user
      ? sb.from('orders').select('id,created_ts,data').order('created_ts', { ascending: false })
      : Promise.resolve({ data: [] }),
    user ? sb.from('saved_promos').select('code').eq('user_id', user.id) : Promise.resolve({ data: [] })
  ]);
  [st, pr, se, od, sp].forEach((r) => check(r, 'Tải dữ liệu'));
  const settings = Object.fromEntries((se.data || []).map((r) => [r.key, r.value]));
  return {
    stations: (st.data || []).map((r) => r.data),
    promoCodes: (pr.data || []).map((r) => r.data),
    orders: (od.data || []).map((r) => r.data),
    savedPromos: (sp.data || []).map((r) => r.code),
    baseFarePerStation: typeof settings.baseFarePerStation === 'number' ? settings.baseFarePerStation : null
  };
};

// Tạo "ảnh chụp" để biết sau này cái gì đã đổi.
export const snapshotOf = (state) => ({
  stations: new Map(state.stations.map((s) => [s.id, stable(s)])),
  promoCodes: new Map(state.promoCodes.map((p) => [p.code, stable(p)])),
  orders: new Map(state.orders.map((o) => [o.id, stable(o)])),
  savedPromos: new Set(state.savedPromos),
  baseFarePerStation: state.baseFarePerStation
});

const diffTable = async (sb, table, key, prev, nextRows, nextKey, isRowChanged) => {
  const nextMap = new Map(nextRows.map((r) => [r[nextKey], r]));
  const upserts = nextRows.filter((r) => isRowChanged(r, prev.get(r[nextKey])));
  const removed = [...prev.keys()].filter((k) => !nextMap.has(k));
  if (upserts.length) check(await sb.from(table).upsert(upserts), `Ghi ${table}`);
  for (const k of removed) check(await sb.from(table).delete().eq(key, k), `Xóa ${table}`);
};

// Đẩy phần thay đổi lên server. Quyền ghi do RLS quyết định: khách chỉ ghi được đơn của mình,
// admin ghi được ga / mã / giá / mọi đơn.
export const pushChanges = async (sb, user, prevSnap, next) => {
  const isAdmin = user?.role === 'admin';
  if (isAdmin) {
    await diffTable(
      sb, 'stations', 'id', prevSnap.stations,
      next.stations.map((s, i) => ({ id: s.id, position: i, data: s })), 'id',
      (r, old) => old !== stable(r.data)
    );
    await diffTable(
      sb, 'promo_codes', 'code', prevSnap.promoCodes,
      next.promoCodes.map((p, i) => ({ code: p.code, position: i, data: p })), 'code',
      (r, old) => old !== stable(r.data)
    );
    if (prevSnap.baseFarePerStation !== next.baseFarePerStation) {
      check(
        await sb.from('settings').upsert({ key: 'baseFarePerStation', value: next.baseFarePerStation }),
        'Ghi giá cơ sở'
      );
    }
  }
  if (user) {
    const mine = isAdmin ? next.orders : next.orders.filter((o) => o.userId === user.id);
    const prevMine = prevSnap.orders;
    await diffTable(
      sb, 'orders', 'id', prevMine,
      mine.map((o) => ({ id: o.id, user_id: o.userId, created_ts: o.createdTimestamp || 0, data: o })), 'id',
      (r, old) => old !== stable(r.data)
    );
    // Ví ưu đãi của chính người dùng
    const added = next.savedPromos.filter((c) => !prevSnap.savedPromos.has(c));
    const removed = [...prevSnap.savedPromos].filter((c) => !next.savedPromos.includes(c));
    if (added.length) check(await sb.from('saved_promos').upsert(added.map((code) => ({ user_id: user.id, code }))), 'Ghi ví ưu đãi');
    for (const code of removed) check(await sb.from('saved_promos').delete().eq('user_id', user.id).eq('code', code), 'Xóa mã đã lưu');
  }
};

// Gieo dữ liệu mẫu lần đầu (chỉ admin ghi được; chạy khi bảng ga còn trống).
export const seedIfEmpty = async (sb, seed) => {
  const { count, error } = await sb.from('stations').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if (count && count > 0) return false;
  check(await sb.from('stations').upsert(seed.stations.map((s, i) => ({ id: s.id, position: i, data: s }))), 'Gieo ga');
  check(await sb.from('promo_codes').upsert(seed.promoCodes.map((p, i) => ({ code: p.code, position: i, data: p }))), 'Gieo mã');
  check(await sb.from('settings').upsert({ key: 'baseFarePerStation', value: seed.baseFarePerStation }), 'Gieo giá');
  if (seed.orders && seed.orders.length > 0) {
    check(
      await sb.from('orders').upsert(
        seed.orders.map((o) => ({ id: o.id, user_id: o.userId, created_ts: o.createdTimestamp || 0, data: o }))
      ),
      'Gieo đơn hàng'
    );
  }
  return true;
};

export const signIn = async (sb, email, password) => {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Email hoặc mật khẩu không chính xác!');
  return data.user;
};

export const signUp = async (sb, name, email, password) => {
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
  if (error) throw new Error(error.message.includes('registered') ? 'Email này đã được đăng ký.' : error.message);
  return data; // data.session null nghĩa là dự án đang bật xác nhận email
};
