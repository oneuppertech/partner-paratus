-- =====================================================================
-- Paratus agent portal: schema + read-only RPCs
-- Agents never touch tables directly. Every read goes through a
-- SECURITY DEFINER function that resolves the agent from auth.uid()
-- and only returns rows where loans.agent_id = that agent.
-- =====================================================================

-- 1. Link agents to auth users -----------------------------------------
alter table public.agents
  add column if not exists user_id uuid unique references auth.users(id) on delete set null,
  add column if not exists portal_enabled boolean not null default false,
  add column if not exists must_change_password boolean not null default true;

-- 2. Allow the 'agent' role on profiles ---------------------------------
-- (constraint name assumed to be the Postgres default; check with \d public.profiles)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role = any (array['super_admin','admin','staff','viewer','agent']));

-- 3. WhatsApp contacts used by the chat widget --------------------------
create table if not exists public.agent_portal_contacts (
  merchant_id       uuid primary key references public.merchants(id) on delete cascade,
  payments_whatsapp text not null,   -- admin line, digits only, e.g. 2348012345678
  support_whatsapp  text not null,   -- staff line, digits only
  updated_at        timestamptz default now()
);
alter table public.agent_portal_contacts enable row level security;
-- no policies on purpose: only the definer RPC below can read it

-- Replace the placeholders, then run once
insert into public.agent_portal_contacts (merchant_id, payments_whatsapp, support_whatsapp)
select id, '2348025253804', '2347061567425' from public.merchants
on conflict (merchant_id) do nothing;

-- 4. Helper: who is the calling agent? ----------------------------------
create or replace function public._agent_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select id from public.agents
  where user_id = auth.uid() and portal_enabled = true and status = 'active'
  limit 1
$$;

-- 5. agent_me ---------------------------------------------------------
create or replace function public.agent_me()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select to_jsonb(x) from (
    select id, merchant_id, full_name, alias, email, phone, location,
           agreed_rate, status, must_change_password, created_at
    from public.agents where id = public._agent_id()
  ) x
$$;

-- 6. agent_get_contacts -----------------------------------------------
create or replace function public.agent_get_contacts()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select to_jsonb(c) from (
    select payments_whatsapp, support_whatsapp
    from public.agent_portal_contacts
    where merchant_id = (select merchant_id from public.agents where id = public._agent_id())
  ) c
$$;

-- 7. agent_mark_password_changed --------------------------------------
create or replace function public.agent_mark_password_changed()
returns void
language sql security definer
set search_path = public
as $$
  update public.agents set must_change_password = false where user_id = auth.uid()
$$;

-- 8. agent_get_loans (flat list; extensions carry parent_loan_id) -----------
create or replace function public.agent_get_loans()
returns table (
  id uuid, parent_loan_id uuid, loan_type text,
  customer_id uuid, customer_name text, customer_phone text, customer_account_number text,
  facility_name text, loan_amount numeric, agreed_rate numeric,
  tenure_days integer, base_tenure_days integer,
  disbursed_at date, expiry_date date, interest_payable numeric,
  status text, amount_repaid numeric
)
language sql stable security definer
set search_path = public
as $$
  select l.id, l.parent_loan_id, coalesce(l.loan_type, 'new'),
         l.customer_id, c.full_name, c.phone, c.account_number,
         b.name, l.loan_amount, l.agreed_rate,
         l.tenure_days, l.base_tenure_days,
         l.disbursed_at, l.expiry_date, l.interest_payable,
         l.status,
         coalesce((select sum(r.amount) from public.repayments r where r.loan_id = l.id), 0)
  from public.loans l
  join public.customers c on c.id = l.customer_id
  left join public.bank_facilities f on f.id = l.facility_id
  left join public.banks b on b.id = f.bank_id
  where l.agent_id = public._agent_id()
  order by l.disbursed_at desc, l.created_at desc
$$;

-- 9. agent_get_customers (no BVN / NIN / balances exposed) ------------------
create or replace function public.agent_get_customers()
returns table (
  id uuid, full_name text, phone text, email text, account_number text,
  status text, bank_name text, created_at timestamptz,
  loans_count bigint, active_loans bigint, total_borrowed numeric
)
language sql stable security definer
set search_path = public
as $$
  select c.id, c.full_name, c.phone, c.email, c.account_number,
         c.status, b.name, c.created_at,
         count(l.id)  filter (where coalesce(l.loan_type, 'new') = 'new'),
         count(l.id)  filter (where l.status = 'active' and coalesce(l.loan_type, 'new') = 'new'),
         coalesce(sum(l.loan_amount) filter (where coalesce(l.loan_type, 'new') = 'new'), 0)
  from public.customers c
  left join public.loans l on l.customer_id = c.id and l.agent_id = public._agent_id()
  left join public.banks b on b.id = c.bank_id
  where public._agent_id() is not null
    and (
      exists (select 1 from public.loans x where x.customer_id = c.id and x.agent_id = public._agent_id())
      or exists (select 1 from public.customer_applications a
                 where a.customer_id = c.id and a.agent_id = public._agent_id())
    )
  group by c.id, b.name
  order by c.created_at desc
$$;

-- 10. agent_get_customer_detail -----------------------------------------
create or replace function public.agent_get_customer_detail(p_customer_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_agent uuid := public._agent_id();
begin
  if v_agent is null then raise exception 'Not authorised'; end if;

  if not (
    exists (select 1 from public.loans where customer_id = p_customer_id and agent_id = v_agent)
    or exists (select 1 from public.customer_applications where customer_id = p_customer_id and agent_id = v_agent)
  ) then
    raise exception 'Not authorised';
  end if;

  return jsonb_build_object(
    'customer', (
      select to_jsonb(x) from (
        select id, full_name, phone, email, account_number, status, address, created_at
        from public.customers where id = p_customer_id
      ) x
    ),
    'loans', coalesce((
      select jsonb_agg(to_jsonb(y) order by y.disbursed_at desc) from (
        select l.id, l.parent_loan_id, coalesce(l.loan_type, 'new') as loan_type,
               l.loan_amount, l.agreed_rate, l.tenure_days, l.disbursed_at,
               l.expiry_date, l.status, l.interest_payable
        from public.loans l
        where l.customer_id = p_customer_id and l.agent_id = v_agent
      ) y
    ), '[]'::jsonb),
    'repayments', coalesce((
      select jsonb_agg(to_jsonb(z) order by z.payment_date desc) from (
        select rp.id, rp.loan_id, rp.amount, rp.payment_date, rp.method
        from public.repayments rp
        join public.loans l on l.id = rp.loan_id
        where l.customer_id = p_customer_id and l.agent_id = v_agent
      ) z
    ), '[]'::jsonb)
  );
end;
$$;

-- 11. agent_dashboard_stats ---------------------------------------------
-- Counts use root loans only (loan_type = 'new'); extensions roll up into their parent.
-- Status buckets mirror the admin badge: >5 days left = active, 1-5 = expiring, <=0 = closed.
create or replace function public.agent_dashboard_stats()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_agent uuid := public._agent_id();
  result  jsonb;
begin
  if v_agent is null then raise exception 'Not authorised'; end if;

  with roots as (
    select * from public.loans
    where agent_id = v_agent and coalesce(loan_type, 'new') = 'new'
  )
  select jsonb_build_object(
    'customers',      (select count(distinct customer_id) from public.loans where agent_id = v_agent),
    'total_loans',    count(*),
    'active',         count(*) filter (where status = 'active' and expiry_date - current_date > 5),
    'expiring',       count(*) filter (where status = 'active' and expiry_date - current_date between 1 and 5),
    'closed',         count(*) filter (where status = 'active' and expiry_date - current_date <= 0),
    'completed',      count(*) filter (where status = 'completed'),
    'defaulted',      count(*) filter (where status = 'defaulted'),
    'total_disbursed', coalesce(sum(loan_amount), 0),
    'interest_payable', coalesce(sum(interest_payable), 0),
    'amount_repaid',  (
      select coalesce(sum(rp.amount), 0)
      from public.repayments rp join public.loans l on l.id = rp.loan_id
      where l.agent_id = v_agent
    ),
    'monthly', (
      select coalesce(jsonb_agg(
               jsonb_build_object('month', to_char(m, 'Mon'), 'amount', coalesce(s.amt, 0))
               order by m), '[]'::jsonb)
      from generate_series(date_trunc('month', current_date) - interval '5 months',
                           date_trunc('month', current_date), interval '1 month') m
      left join (
        select date_trunc('month', disbursed_at) as mm, sum(loan_amount) as amt
        from roots group by 1
      ) s on s.mm = m
    ),
    'expiring_soon', coalesce((
      select jsonb_agg(e order by e.expiry_date) from (
        select r.id, c.full_name as customer_name, r.loan_amount, r.expiry_date,
               (r.expiry_date - current_date) as days_left
        from roots r join public.customers c on c.id = r.customer_id
        where r.status = 'active' and r.expiry_date - current_date between 1 and 5
        order by r.expiry_date
        limit 8
      ) e
    ), '[]'::jsonb)
  )
  into result
  from roots;

  return result;
end;
$$;

-- 12. Lock down execution -------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    '_agent_id()', 'agent_me()', 'agent_get_contacts()', 'agent_mark_password_changed()',
    'agent_get_loans()', 'agent_get_customers()', 'agent_get_customer_detail(uuid)',
    'agent_dashboard_stats()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
