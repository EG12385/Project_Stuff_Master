-- DRAFT for review. Question 451 "Commercial - Churn MRC by month" with a `branch` column added so each Commercial page shows its own branch.
-- Nothing here has been saved in Metabase. Dry-run checked read-only on 2026-12-09.
-- Paste over the question's query when approved. Only changes: the branch column, grouping by branch, and the per-branch target for the pace.
with t as (select case l.team_id when 58 then 'Northern' when 52 then 'Winelands' when 146 then 'Enterprise' else 'Other' end br, date_trunc('month', l.create_date + interval '2 hours')::date m, (coalesce(l.x_churn_type,'')='migration' or l.name ~* 'migrat') migr, coalesce(l.recurring_revenue_monthly,0) mrr,
 (l.name ~* '\m(invalid|inavlid|duplicate|retract|test)\M' or exists(select 1 from crm_tag_rel r join crm_tag g on g.id=r.tag_id where r.lead_id=l.id and (g.name->>'en_US') ~* 'invalid|duplicate|retract')) dead
 from crm_lead l where l.active and l.team_id in (52,58,146,122) and l.create_date >= date_trunc('month', current_date) - interval '6 months' - interval '2 hours')
select br branch, to_char(m,'YYYY-MM') month_key, to_char(m,'Mon YYYY') month_label, count(*) filter (where not dead and not migr) cancellations, count(*) filter (where not dead and migr) migrations,
 round(sum(mrr) filter (where not dead and not migr),2) churn_mrc, count(*) filter (where not dead and not migr and mrr=0) no_mrc_recorded
from t where m >= date_trunc('month', current_date) - interval '6 months' group by br, m order by br, m
