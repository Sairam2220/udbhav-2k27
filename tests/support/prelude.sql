-- The parts of a Supabase database that the migrations expect to exist.
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
do $$ begin create role authenticator login password 'x' noinherit; exception when duplicate_object then null; end $$;
grant anon,authenticated,service_role to authenticator;
create schema auth; create schema storage; create schema extensions;
create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, password text, user_metadata jsonb);
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
grant usage on schema auth to anon,authenticated,service_role; grant execute on function auth.uid() to public;
create table storage.buckets(id text primary key,name text,public boolean);
grant usage on schema public to anon,authenticated,service_role;
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text, metadata jsonb);
alter table auth.users add column if not exists otp text, add column if not exists banned boolean default false;
-- As on Supabase: row level security is on, so without a policy nobody reads.
alter table storage.objects enable row level security;
grant usage on schema storage to anon,authenticated,service_role;
grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
