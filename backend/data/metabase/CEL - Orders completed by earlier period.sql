-- CEL - Orders completed in the four earlier billing periods (new Metabase question for the CEL portfolio page).
-- Same logic and scope as 'CEL - Last four billing periods' (card 425), but one row per completed order, with back = months back (1 to 4) and period_label.
-- Create as a native SQL question in the 'ICTGlobe Live Dashboard' collection with the same {{unit}} text variable (default All) as card 425.
with ks as (select date_trunc('month', current_date)::date k0),
cur as (select case when current_date < (case when k0 < date '2026-10-01' then k0 + 5 when k0 = date '2026-10-01' then k0 + 5 else k0 + 3 end) then (k0 - interval '1 month')::date else k0 end k from ks),
p as (select (case when k < date '2026-10-01' then k + 5 when k = date '2026-10-01' then k + 5 else k + 3 end) ps, (case when (k + interval '1 month')::date < date '2026-10-01' then (k + interval '1 month')::date + 5 when (k + interval '1 month')::date = date '2026-10-01' then (k + interval '1 month')::date + 5 else (k + interval '1 month')::date + 3 end) - 1 pe,
 (case when (k + interval '-1 month')::date < date '2026-10-01' then (k + interval '-1 month')::date + 5 when (k + interval '-1 month')::date = date '2026-10-01' then (k + interval '-1 month')::date + 5 else (k + interval '-1 month')::date + 3 end) lps, (case when k < date '2026-10-01' then k + 5 when k = date '2026-10-01' then k + 5 else k + 3 end) - 1 lpe,
 (case when (k + interval '-2 month')::date < date '2026-10-01' then (k + interval '-2 month')::date + 5 when (k + interval '-2 month')::date = date '2026-10-01' then (k + interval '-2 month')::date + 5 else (k + interval '-2 month')::date + 3 end) l2s, (case when (k + interval '-1 month')::date < date '2026-10-01' then (k + interval '-1 month')::date + 5 when (k + interval '-1 month')::date = date '2026-10-01' then (k + interval '-1 month')::date + 5 else (k + interval '-1 month')::date + 3 end) - 1 l2e,
 (case when (k + interval '-3 month')::date < date '2026-10-01' then (k + interval '-3 month')::date + 5 when (k + interval '-3 month')::date = date '2026-10-01' then (k + interval '-3 month')::date + 5 else (k + interval '-3 month')::date + 3 end) l3s, (case when (k + interval '-2 month')::date < date '2026-10-01' then (k + interval '-2 month')::date + 5 when (k + interval '-2 month')::date = date '2026-10-01' then (k + interval '-2 month')::date + 5 else (k + interval '-2 month')::date + 3 end) - 1 l3e,
 (case when (k + interval '-4 month')::date < date '2026-10-01' then (k + interval '-4 month')::date + 5 when (k + interval '-4 month')::date = date '2026-10-01' then (k + interval '-4 month')::date + 5 else (k + interval '-4 month')::date + 3 end) l4s, (case when (k + interval '-3 month')::date < date '2026-10-01' then (k + interval '-3 month')::date + 5 when (k + interval '-3 month')::date = date '2026-10-01' then (k + interval '-3 month')::date + 5 else (k + interval '-3 month')::date + 3 end) - 1 l4e from cur),
tg as (select r.lead_id, string_agg(t.name::text, ', ') tags from crm_tag_rel r join crm_tag t on t.id=r.tag_id group by r.lead_id),
o as (
 select l.id, substring(l.name from 'OR#[0-9]+') order_ref, l.name subject, l.x_sof_no sof, s.name->>'en_US' stage, t.name->>'en_US' team,
  case when l.name ilike '%IGLO023%' then 'MSP' when t.name->>'en_US' like 'Leo%' then 'Leo' else 'Orion' end unit,
  coalesce(l.date_open,l.create_date) received, l.date_last_stage_update stage_since, l.date_deadline exp_close,
  l.x_targeted_month target_month, coalesce(nullif(initcap(l.x_annuity_type),''),'Not captured') annuity_type,
  case when up.name is null or up.name ~* '^API User' then 'Unassigned' else regexp_replace(up.name, '^Deactivated - ', '') end cel,
  coalesce(tg.tags,'') tags,
  s.name->>'en_US' in ('Order Request Check','Order Request Checks','Order Vetting','Order Invoicing','Order Operations') is_open,
  s.name->>'en_US' in ('Order Billing','Quality Assurance','Order Done') is_cmp,
  l.name ~* 'stagnant' stagnant,
  (l.name ~* 'pending[ _-]*cancell?ation' or coalesce(tg.tags,'') ~* 'pending[ _-]*cancell?ation') pending_cancel,
  (l.name ~* 'high priority' or coalesce(tg.tags,'') ~* 'high priority') high_priority,
  coalesce(tg.tags,'') ~* 'target.*tbc' target_tbc, (coalesce(tg.tags,'') ~* 'on hold|client delay|vendor delay|wayleave|payment outstanding|proof of payment|pending[ _-]*cancell?ation') on_hold,
  case s.name->>'en_US' when 'Order Request Check' then 1 when 'Order Request Checks' then 1 when 'Order Vetting' then 2 when 'Order Invoicing' then 2 when 'Order Operations' then 30 end stage_limit,
  case when l.x_targeted_month is null then null else (case when ((case when l.x_targeted_month < (case when date_trunc('month', l.x_targeted_month)::date < date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 when date_trunc('month', l.x_targeted_month)::date = date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 else date_trunc('month', l.x_targeted_month)::date + 3 end) then (date_trunc('month', l.x_targeted_month)::date - interval '1 month')::date else date_trunc('month', l.x_targeted_month)::date end) + interval '1 month')::date < date '2026-10-01' then ((case when l.x_targeted_month < (case when date_trunc('month', l.x_targeted_month)::date < date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 when date_trunc('month', l.x_targeted_month)::date = date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 else date_trunc('month', l.x_targeted_month)::date + 3 end) then (date_trunc('month', l.x_targeted_month)::date - interval '1 month')::date else date_trunc('month', l.x_targeted_month)::date end) + interval '1 month')::date + 5 when ((case when l.x_targeted_month < (case when date_trunc('month', l.x_targeted_month)::date < date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 when date_trunc('month', l.x_targeted_month)::date = date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 else date_trunc('month', l.x_targeted_month)::date + 3 end) then (date_trunc('month', l.x_targeted_month)::date - interval '1 month')::date else date_trunc('month', l.x_targeted_month)::date end) + interval '1 month')::date = date '2026-10-01' then ((case when l.x_targeted_month < (case when date_trunc('month', l.x_targeted_month)::date < date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 when date_trunc('month', l.x_targeted_month)::date = date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 else date_trunc('month', l.x_targeted_month)::date + 3 end) then (date_trunc('month', l.x_targeted_month)::date - interval '1 month')::date else date_trunc('month', l.x_targeted_month)::date end) + interval '1 month')::date + 5 else ((case when l.x_targeted_month < (case when date_trunc('month', l.x_targeted_month)::date < date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 when date_trunc('month', l.x_targeted_month)::date = date '2026-10-01' then date_trunc('month', l.x_targeted_month)::date + 5 else date_trunc('month', l.x_targeted_month)::date + 3 end) then (date_trunc('month', l.x_targeted_month)::date - interval '1 month')::date else date_trunc('month', l.x_targeted_month)::date end) + interval '1 month')::date + 3 end) - 1 end target_due
 from crm_lead l
 join crm_stage s on s.id=l.stage_id join crm_team t on t.id=l.team_id
 left join res_users u on u.id=l.user_id left join res_partner up on up.id=u.partner_id
 left join tg on tg.lead_id=l.id
 where l.active and l.date_deadline >= current_date - 160 and t.name->>'en_US' in ('Orion Orders','Leo Orders')
),
d as (
 select o.*, extract(epoch from (now() - coalesce(stage_since, received)))/86400.0 days_in_stage,
  (is_open and not target_tbc and target_due is not null and current_date > target_due) past_target,
  (is_open and not target_tbc and stage_limit is not null and extract(epoch from (now() - coalesce(stage_since, received)))/86400.0 > stage_limit and not (target_due is not null and current_date <= target_due)) over_limit
 from o
)
select to_char(exp_close,'YYYY-MM-DD') completed_on,
 case when exp_close between p.lps and p.lpe then 1 when exp_close between p.l2s and p.l2e then 2 when exp_close between p.l3s and p.l3e then 3 else 4 end back,
 case when exp_close between p.lps and p.lpe then to_char(p.lps,'DD Mon YYYY') || ' – ' || to_char(p.lpe,'DD Mon YYYY')
      when exp_close between p.l2s and p.l2e then to_char(p.l2s,'DD Mon YYYY') || ' – ' || to_char(p.l2e,'DD Mon YYYY')
      when exp_close between p.l3s and p.l3e then to_char(p.l3s,'DD Mon YYYY') || ' – ' || to_char(p.l3e,'DD Mon YYYY')
      else to_char(p.l4s,'DD Mon YYYY') || ' – ' || to_char(p.l4e,'DD Mon YYYY') end period_label,
 case when cel = 'Unassigned' then 'No CEL assigned' else cel end cel, unit, order_ref, sof, annuity_type, replace(stage,'Order ','') stage, subject
from d cross join p where is_cmp and not pending_cancel and exp_close between p.l4s and p.lpe and ({{unit}} = 'All' or unit = {{unit}})
order by exp_close desc, cel
