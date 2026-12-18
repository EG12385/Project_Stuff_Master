-- Enterprise - CEL orders. Database 4 (Aluxium, Postgres). Read-only. One row per ACTIVE order of the "Enterprise Orders" team (about 140 since Oct 2025),
-- whoever owns it: the Enterprise CEL page filters to the CEL. Same stages and the same completion date as the Operations questions:
--   open = Order Request Check / Vetting / Invoicing / Operations;  completed = Order Billing / Quality Assurance / Order Done, completed_on = the order's expected-close date (the date it last changed stage when no expected-close date was captured).
-- Flags come straight from the order's name and tags (the same words the Operations register uses). SLiM works out the billing period from completed_on.
-- DRAFT: checked on the stages and owners above; the flags are the same patterns as the Operations register.
with tg as (select r.lead_id, string_agg(t.name::text, ', ') tags from crm_tag_rel r join crm_tag t on t.id = r.tag_id group by r.lead_id)
select substring(l.name from 'OR#[0-9]+') order_ref, l.name subject, l.x_sof_no sof,
  replace(s.name->>'en_US', 'Order ', '') stage,
  case when up.name is null or up.name ~* '^API User' then 'Unassigned' else regexp_replace(up.name, '^Deactivated - ', '') end cel,
  to_char(coalesce(l.date_open, l.create_date) + interval '2 hours', 'YYYY-MM-DD') received,
  to_char(coalesce(l.date_last_stage_update, l.date_open, l.create_date) + interval '2 hours', 'YYYY-MM-DD') stage_since,
  round((extract(epoch from (now() - coalesce(l.date_last_stage_update, l.date_open, l.create_date))) / 86400.0)::numeric, 1) days_in_stage,
  to_char(l.x_targeted_month, 'YYYY-MM-DD') target_month,
  coalesce(nullif(initcap(l.x_annuity_type), ''), 'Not captured') annuity_type,
  coalesce(tg.tags, '') tags,
  s.name->>'en_US' in ('Order Request Check', 'Order Request Checks', 'Order Vetting', 'Order Invoicing', 'Order Operations') is_open,
  s.name->>'en_US' in ('Order Billing', 'Quality Assurance', 'Order Done') is_cmp,
  case when s.name->>'en_US' in ('Order Billing', 'Quality Assurance', 'Order Done') then to_char(coalesce(l.date_deadline, l.date_last_stage_update + interval '2 hours'), 'YYYY-MM-DD') end completed_on,
  (l.name ~* 'stagnant') stagnant,
  (l.name ~* 'pending[ _-]*cancell?ation' or coalesce(tg.tags, '') ~* 'pending[ _-]*cancell?ation') pending_cancel,
  (l.name ~* 'high priority' or coalesce(tg.tags, '') ~* 'high priority') high_priority,
  (coalesce(tg.tags, '') ~* 'target.*tbc') target_tbc,
  (coalesce(tg.tags, '') ~* 'on hold|client delay|vendor delay|wayleave|payment outstanding|proof of payment') on_hold
from crm_lead l
join crm_stage s on s.id = l.stage_id
join crm_team t on t.id = l.team_id
left join res_users u on u.id = l.user_id
left join res_partner up on up.id = u.partner_id
left join tg on tg.lead_id = l.id
where l.active and t.name->>'en_US' = 'Enterprise Orders'
order by coalesce(l.date_deadline, l.create_date) desc
limit 1000
