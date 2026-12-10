with cal as (select g::date d from generate_series(current_date - 40, current_date + 1, interval '1 day') g where extract(isodow from g) < 6 and g::date not in (date '2026-01-01',date '2026-03-21',date '2026-04-03',date '2026-04-06',date '2026-04-27',date '2026-05-01',date '2026-06-16',date '2026-08-10',date '2026-09-24',date '2026-12-16',date '2026-12-25',date '2027-01-01',date '2027-03-22',date '2027-03-26',date '2027-03-29',date '2027-04-27',date '2027-06-16',date '2027-08-09',date '2027-09-24',date '2027-12-16',date '2027-12-27')),
pr as (select n, td, case {{period}} when 'today' then td::timestamp when 'yesterday' then (select max(c.d) from cal c where c.d < td)::timestamp when 'mtd' then date_trunc('month', td)::timestamp when '30d' then n - interval '30 days' else n - interval '7 days' end pf,
  case {{period}} when 'yesterday' then td::timestamp else n end pt,
  case {{period}} when 'today' then 'Today' when 'yesterday' then 'Previous working day' when 'mtd' then 'Month to date' when '30d' then 'Last 30 days' else 'Last 7 days' end plabel
 from (select (now() at time zone 'Africa/Johannesburg') n, (now() at time zone 'Africa/Johannesburg')::date td) z),

x as (select coalesce((select rp.name from res_users ru join res_partner rp on rp.id = ru.partner_id where ru.id = t.user_id), 'Unassigned') agent,
  case when t.helpdesk_id = 9 then 'Debtors' when t.helpdesk_id = 10 then 'Creditors' else 'Accounts' end grp,
  (t.resolve_date + interval '2 hours') rd, (t.create_date + interval '2 hours') cd
 from helpdesk_ticket t
 where t.id > (select max(id) from helpdesk_ticket) - 60000 and t.helpdesk_id in (9,195,188,217,209,183,10) and t.active and t.state in ('resolved','closed') and t.resolve_date is not null
  and not exists(select 1 from helpdesk_ticket_helpdesk_ticket_tag_rel jr join helpdesk_ticket_tag jg on jg.id = jr.helpdesk_ticket_tag_id where jr.helpdesk_ticket_id = t.id and jg.name ~* '^(spam|duplicate)$'))
select x.agent, mode() within group (order by x.grp) queue_group,
 count(*) filter (where x.rd >= pr.pf and x.rd < pr.pt) closed_period,
 count(*) filter (where x.rd::date = pr.td) closed_today,
 count(*) filter (where x.rd >= pr.pf - (pr.pt - pr.pf) and x.rd < pr.pf) closed_last_period,
 round((avg(extract(epoch from (x.rd - x.cd)) / 86400.0) filter (where x.rd >= pr.pf and x.rd < pr.pt))::numeric, 1) avg_days_to_close,
 max((select plabel from pr)) period_label
from x, pr group by x.agent
having count(*) filter (where x.rd >= pr.pf - (pr.pt - pr.pf) and x.rd < pr.pt) > 0
order by closed_period desc, x.agent