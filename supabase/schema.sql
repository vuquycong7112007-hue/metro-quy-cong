-- Metro Quý Công – lược đồ Supabase (chạy một lần trong SQL Editor)
-- Bảng dùng cột jsonb "data" để giữ nguyên cấu trúc dữ liệu mà giao diện đang dùng.

create extension if not exists pgcrypto;

-- 1. Hồ sơ người dùng (gắn với Supabase Auth) -------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

-- Tự tạo hồ sơ khi có tài khoản mới. Vai trò luôn là customer:
-- khách không thể tự đăng ký làm admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, role)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)),
          new.email,
          'customer')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 2. Dữ liệu hệ thống ---------------------------------------------------------
create table if not exists public.stations (
  id text primary key,
  position int not null default 0,
  data jsonb not null
);

create table if not exists public.promo_codes (
  code text primary key,
  position int not null default 0,
  data jsonb not null
);

create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.orders (
  id text primary key,
  user_id text not null,
  created_ts bigint not null default 0,
  data jsonb not null
);
create index if not exists orders_user_idx on public.orders(user_id);

create table if not exists public.saved_promos (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  primary key (user_id, code)
);

-- 3. Phân quyền theo dòng (RLS) ----------------------------------------------
alter table public.profiles     enable row level security;
alter table public.stations     enable row level security;
alter table public.promo_codes  enable row level security;
alter table public.settings     enable row level security;
alter table public.orders       enable row level security;
alter table public.saved_promos enable row level security;

drop policy if exists profiles_self_read   on public.profiles;
drop policy if exists profiles_admin_read  on public.profiles;
create policy profiles_self_read  on public.profiles for select using (id = auth.uid());
create policy profiles_admin_read on public.profiles for select using (public.is_admin());

-- Ga, mã giảm giá, cài đặt: ai cũng xem được, chỉ admin sửa.
do $$ declare t text; begin
  foreach t in array array['stations','promo_codes','settings'] loop
    execute format('drop policy if exists %I_read on public.%I', t, t);
    execute format('drop policy if exists %I_admin_write on public.%I', t, t);
    execute format('create policy %I_read on public.%I for select using (true)', t, t);
    execute format('create policy %I_admin_write on public.%I for all using (public.is_admin()) with check (public.is_admin())', t, t);
  end loop;
end $$;

-- Đơn hàng: khách chỉ thấy và sửa đơn của mình; admin thấy và sửa tất cả.
drop policy if exists orders_owner_read   on public.orders;
drop policy if exists orders_owner_insert on public.orders;
drop policy if exists orders_owner_update on public.orders;
drop policy if exists orders_admin_all    on public.orders;
create policy orders_owner_read   on public.orders for select using (user_id = auth.uid()::text);
create policy orders_owner_insert on public.orders for insert with check (user_id = auth.uid()::text);
create policy orders_owner_update on public.orders for update using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
create policy orders_admin_all    on public.orders for all using (public.is_admin()) with check (public.is_admin());

-- Ví ưu đãi: chỉ chủ ví.
drop policy if exists saved_promos_owner on public.saved_promos;
create policy saved_promos_owner on public.saved_promos for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4. Tài khoản demo ----------------------------------------------------------
-- khachhang@metroquycong.vn / 123456   (khách)
-- admin@metroquycong.vn     / 123456   (quản trị)
do $$
declare cust uuid := '00000000-0000-0000-0000-0000000000c1';
        adm  uuid := '00000000-0000-0000-0000-0000000000a1';
begin
  if not exists (select 1 from auth.users where id = cust) then
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
                            raw_app_meta_data,raw_user_meta_data,created_at,updated_at,
                            confirmation_token,email_change,email_change_token_new,recovery_token)
    values ('00000000-0000-0000-0000-000000000000',cust,'authenticated','authenticated',
            'khachhang@metroquycong.vn',crypt('123456',gen_salt('bf')),now(),
            '{"provider":"email","providers":["email"]}','{"name":"Vũ Quý Công"}',now(),now(),'','','','');
    insert into auth.identities (id,user_id,identity_data,provider,provider_id,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),cust,jsonb_build_object('sub',cust::text,'email','khachhang@metroquycong.vn'),
            'email',cust::text,now(),now(),now());
  end if;
  if not exists (select 1 from auth.users where id = adm) then
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
                            raw_app_meta_data,raw_user_meta_data,created_at,updated_at,
                            confirmation_token,email_change,email_change_token_new,recovery_token)
    values ('00000000-0000-0000-0000-000000000000',adm,'authenticated','authenticated',
            'admin@metroquycong.vn',crypt('123456',gen_salt('bf')),now(),
            '{"provider":"email","providers":["email"]}','{"name":"Quản trị viên Metro Quý Công"}',now(),now(),'','','','');
    insert into auth.identities (id,user_id,identity_data,provider,provider_id,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),adm,jsonb_build_object('sub',adm::text,'email','admin@metroquycong.vn'),
            'email',adm::text,now(),now(),now());
  end if;
  update public.profiles set role = 'admin' where id = adm;
end $$;

-- 5. Quyền truy cập API --------------------------------------------------------
-- Dự án Supabase mới không tự cấp quyền cho bảng mới, nên cấp tường minh.
-- Quyền theo dòng vẫn do RLS ở mục 3 quyết định.
grant usage on schema public to anon, authenticated;
grant select on public.stations, public.promo_codes, public.settings to anon, authenticated;
grant insert, update, delete on public.stations, public.promo_codes, public.settings to authenticated;
grant select, insert, update, delete on public.orders, public.saved_promos to authenticated;
grant select on public.profiles to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
