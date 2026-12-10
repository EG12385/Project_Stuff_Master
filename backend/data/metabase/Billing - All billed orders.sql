-- Billing - All billed orders (new Metabase question for the Operations page). Same logic as 'Billing - NRC billed' (card 431) but with every
-- billed order of the period (not only the ones with an NRC), plus category, order_id and the CRM link.
-- Create as a native SQL question in the 'ICTGlobe Live Dashboard' collection, with the same {{period}} number variable (default 0) as the other Billing questions.
with ks as (select date_trunc('month', current_date)::date k0),
cur as (select case when current_date < (case when k0 < date '2026-10-01' then k0 + 5 when k0 = date '2026-10-01' then k0 + 5 else k0 + 3 end) then (k0 - interval '1 month')::date else k0 end kc from ks),
pk as (select (kc - make_interval(months => {{period}}::int))::date k from cur),
p as (select (case when k < date '2026-10-01' then k + 5 when k = date '2026-10-01' then k + 5 else k + 3 end) ps, (case when (k + interval '1 month')::date < date '2026-10-01' then (k + interval '1 month')::date + 5 when (k + interval '1 month')::date = date '2026-10-01' then (k + interval '1 month')::date + 5 else (k + interval '1 month')::date + 3 end) - 1 pe from pk),
fa as materialized (select u.id uid, u.partner_id pid, case when rp.name ilike '%xanthe%' then 'Xanthe' when rp.name ilike '%mmathapelo%' then 'Mmathapelo' else 'Favour' end fa
 from res_users u join res_partner rp on rp.id = u.partner_id where rp.name ~* 'xanthe zealand|mmathapelo mahlangu|favour chiweyu'),
tg as (select r.lead_id, string_agg(t.name::text, ', ') tags from crm_tag_rel r join crm_tag t on t.id = r.tag_id group by r.lead_id),
o as materialized (select l.id, l.name subject, substring(l.name from 'OR#\s?([0-9]{5,6})') order_no, l.x_sof_no sof, s.name->>'en_US' stage, t.name->>'en_US' team,
  case when l.name ~* '\mMSP\M' or l.name ilike '%IGLO023%' then 'MSP' when t.id = 17 then 'Winelands' when t.id = 57 then 'Northern' when t.id = 144 then 'Enterprise' else 'Networks' end unit,
  l.date_deadline comp, l.date_last_stage_update::date stage_entered, coalesce(l.recurring_revenue_monthly,0) mrc, coalesce(l.expected_revenue,0) nrc,
  coalesce(nullif(initcap(l.x_annuity_type),''),'Not captured') annuity_type, coalesce(tg.tags,'') tags,
  (l.name ~* 'cancel' or coalesce(tg.tags,'') ~* 'cancel') cancelled
 from crm_lead l join crm_stage s on s.id = l.stage_id join crm_team t on t.id = l.team_id left join tg on tg.lead_id = l.id, p
 where l.active and t.id in (17,57,144,121) and s.name->>'en_US' in ('Order Billing','Quality Assurance','Order Done')
  and (s.name->>'en_US' = 'Order Billing' or l.date_deadline >= p.ps - 62 or l.date_last_stage_update >= p.ps - 62)),
bt as (select t.opportunity_id lead_id, count(*) n_tasks,
  (array_agg(st.name->>'en_US' order by (st.name->>'en_US' = 'Done'), t.id))[1] task_status,
  min(t.create_date) task_created,
  max(coalesce(t.date_end, t.date_last_stage_update)) filter (where st.name->>'en_US' = 'Done')::date task_done_on,
  (array_agg(fa.fa order by t.id) filter (where fa.fa is not null))[1] task_fa
 from project_task t join project_task_type st on st.id = t.stage_id left join project_task_user_rel ur on ur.task_id = t.id left join fa on fa.uid = ur.user_id
 where t.project_id = 15 and t.opportunity_id in (select id from o) group by t.opportunity_id),
nt as (select o.id lead_id, x.n_notes, x.first_note, x.note_fa from o cross join lateral (
  select count(*) n_notes, min(m.date + interval '2 hours')::date first_note, (array_agg(fa.fa order by m.date))[1] note_fa
  from mail_message m join fa on fa.pid = m.author_id
  where m.model = 'crm.lead' and m.res_id = o.id and m.message_type in ('comment','email') and pg_column_size(m.body) > 60) x
 where x.n_notes > 0),
b as (select o.*, coalesce(bt.task_status, 'No Billing task') task_status, coalesce(bt.n_tasks,0) n_tasks, bt.task_done_on, bt.task_fa, nt.note_fa, coalesce(nt.n_notes,0) n_notes, nt.first_note,
  coalesce(bt.task_status,'') = 'Done' done,
  case when coalesce(bt.task_status,'') = 'Done' then coalesce(nt.note_fa, bt.task_fa, 'Unassigned') else coalesce(bt.task_fa, nt.note_fa, 'Unassigned') end fa_name,
  case when coalesce(bt.task_status,'') = 'Done' then coalesce(nt.first_note, bt.task_done_on, o.comp) end load_date
 from o left join bt on bt.lead_id = o.id left join nt on nt.lead_id = o.id),
c as (select b.*,
  case when not done then null when annuity_type = 'Migration' then 'Internal migration' when annuity_type in ('Replace','Renewal') then 'Replacement'
   when annuity_type = 'New' and mrc > 0 then 'New service' when mrc = 0 and nrc > 0 then 'NRC only' when mrc = 0 and nrc = 0 then 'No charge recorded' else 'Unclassified' end category,
  (done and nrc > 0) has_nrc,
  (stage = 'Order Billing' and not done and not cancelled) to_bill,
  greatest(0, current_date - coalesce(comp, stage_entered)) age_days
 from b),
q as (select c.*, (done and load_date between p.ps and p.pe) billed, (load_date - comp) days_to_bill,
  case when age_days <= 2 then '0–2 days' when age_days <= 5 then '3–5 days' when age_days <= 10 then '6–10 days' else 'More than 10 days' end age_bucket,
  ((done and load_date between p.ps and p.pe) or (not done and comp between p.ps and p.pe) or (stage = 'Order Billing' and not done and not cancelled)) in_scope
 from c, p) select to_char(load_date,'YYYY-MM-DD') billed_on, 'OR#' || order_no order_ref, sof, unit, fa_name fa, annuity_type, round(mrc,2) mrc, round(nrc,2) nrc, days_to_bill, stage, subject, category, id order_id, 'https://crm.ictglobe.co.za/web#id=' || id || '&model=crm.lead&view_type=form' url from q where billed and not cancelled order by load_date desc, order_no
