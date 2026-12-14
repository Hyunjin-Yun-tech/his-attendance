-- HIS 출석부 · Supabase 설정
-- Supabase 대시보드 → SQL Editor → New query 에 전체를 붙여넣고 Run.
-- 여러 번 실행해도 안전합니다.

-- 1) 로그인을 허용할 이메일 목록
create table if not exists public.allowed (
  email text primary key
);
alter table public.allowed enable row level security;
-- 아무도 앱에서 이 목록을 읽거나 고치지 못하게 정책을 두지 않습니다 (대시보드에서만 관리).

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.allowed where lower(email) = lower(coalesce(auth.jwt()->>'email','')));
$$;

-- 2) 앱 데이터: "컬렉션/문서id" 경로마다 JSON 한 덩어리
create table if not exists public.docs (
  path text primary key,
  col text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists docs_col_idx on public.docs (col);
alter table public.docs enable row level security;

drop policy if exists docs_rw on public.docs;
create policy docs_rw on public.docs for all to authenticated
  using (public.is_member()) with check (public.is_member());

-- 중첩 객체는 재귀 병합, 그 외(배열 포함)는 통째로 교체
create or replace function public.jsonb_deep_merge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable as $$
declare k text; v jsonb; r jsonb;
begin
  if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(b) is distinct from 'object' then
    return b;
  end if;
  r := a;
  for k, v in select * from jsonb_each(b) loop
    if jsonb_typeof(r->k) = 'object' and jsonb_typeof(v) = 'object' then
      r := jsonb_set(r, array[k], public.jsonb_deep_merge(r->k, v));
    else
      r := r || jsonb_build_object(k, v);
    end if;
  end loop;
  return r;
end $$;

-- 있는 문서에만 병합 (없으면 false → 앱이 새로 만듦)
create or replace function public.doc_update(p_path text, p_patch jsonb) returns boolean
language plpgsql security invoker set search_path = public as $$
begin
  update public.docs
     set data = public.jsonb_deep_merge(data, p_patch), updated_at = now(), updated_by = auth.uid()
   where path = p_path;
  return found;
end $$;

-- 앱(로그인한 사용자)에 테이블·함수 사용 권한 부여
-- (새 프로젝트는 public 스키마의 새 테이블을 자동 공개하지 않는다)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant execute on function public.is_member() to authenticated;
grant execute on function public.doc_update(text, jsonb) to authenticated;
grant execute on function public.jsonb_deep_merge(jsonb, jsonb) to authenticated;

-- 실시간 반영
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 3) 콘티 파일(악보 PDF·사진·음원)
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', true, 33554432)
on conflict (id) do update set public = true, file_size_limit = 33554432;

drop policy if exists files_insert on storage.objects;
drop policy if exists files_update on storage.objects;
drop policy if exists files_delete on storage.objects;
drop policy if exists files_select on storage.objects;
create policy files_select on storage.objects for select to authenticated
  using (bucket_id = 'files' and public.is_member());
create policy files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and public.is_member());
create policy files_update on storage.objects for update to authenticated
  using (bucket_id = 'files' and public.is_member());
create policy files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and public.is_member());

-- 4) 팀 공용 계정 허용 (docs/config.js 의 teamEmail 과 같아야 함)
insert into public.allowed (email) values ('his-team@example.com') on conflict do nothing;
