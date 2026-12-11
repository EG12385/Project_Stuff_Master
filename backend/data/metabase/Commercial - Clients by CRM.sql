-- Commercial - Clients by CRM. Database 2 (BP DB, MySQL). Read-only. No settings.
-- Billing customers linked to each sales rep (customer_user), counted per rep and per branch (a customer linked to two reps counts once in its branch).
-- Active = not stopped (stop_supply) and has a billed service line or an active signed SOF. The roster (rep -> branch) is the same as questions 444 / 445.
with ro as (select 'Nadine Winterbach' rep,'Northern' br union all select 'Chantelle Linford','Northern' union all select 'John Botha','Northern' union all select 'Carmen Furstenburg','Northern' union all select 'Wayne Binder','Northern'
 union all select 'Eugene van der Walt','Winelands' union all select 'Jason Myburgh','Winelands' union all select 'Abri Marais','Winelands' union all select 'Phil Cronje','Winelands' union all select 'Lauren Cornelius','Winelands'
 union all select 'Joe Joubert','Enterprise'),
cl as (
 select ro.br, ro.rep, c.id,
        case when coalesce(c.stop_supply, 0) = 0 and (exists(select 1 from annuities a join annuity_items ai on ai.annuity_id = a.id and ai.deleted_at is null where a.customer_id = c.id and a.deleted_at is null)
                                                       or exists(select 1 from sofs s where s.customer_id = c.id and s.deleted_at is null and s.otp_confirmed = true and s.status = 'active')) then 1 else 0 end as active
 from ro join users u on u.name = ro.rep
 join customer_user cu on cu.user_id = u.id
 join customers c on c.id = cu.customer_id and c.deleted_at is null and coalesce(c.billing_account_number, '') <> ''
)
select 'crm' as level, br as branch, rep as crm, count(distinct id) as clients, count(distinct case when active = 1 then id end) as active from cl group by br, rep
union all
select 'branch', br, null, count(distinct id), count(distinct case when active = 1 then id end) from cl group by br
