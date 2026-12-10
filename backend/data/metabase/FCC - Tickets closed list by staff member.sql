-- The tickets Finance staff closed in the last 70 days (SA time), newest first. The SLiM page groups them into Today, Last 7 days, This month and so on.
with x as (select t.id, t.name subj,
  case t.helpdesk_id when 9 then 'Debtors' when 195 then 'Leo Accounts' when 188 then 'Orion Accounts' when 217 then 'Enterprise Accounts' when 209 then 'ICTGlobe Accounts' when 183 then 'Draco Accounts' else 'Creditors' end pipeline,
  case when t.helpdesk_id = 9 then 'Debtors' when t.helpdesk_id = 10 then 'Creditors' else 'Accounts' end grp,
  initcap(t.state) st,
  coalesce((select rp.name from res_users ru join res_partner rp on rp.id = ru.partner_id where ru.id = t.user_id), 'Unassigned') agent,
  coalesce((select p2.name from res_partner p1 join res_partner p2 on p2.id = p1.commercial_partner_id where p1.id = t.partner_id), (select p1.name from res_partner p1 where p1.id = t.partner_id)) reseller,
  (t.resolve_date + interval '2 hours') rd, (t.create_date + interval '2 hours') cd
 from helpdesk_ticket t
 where t.id > (select max(id) from helpdesk_ticket) - 60000 and t.helpdesk_id in (9,195,188,217,209,183,10) and t.active and t.state in ('resolved','closed') and t.resolve_date is not null
  and not exists(select 1 from helpdesk_ticket_helpdesk_ticket_tag_rel jr join helpdesk_ticket_tag jg on jg.id = jr.helpdesk_ticket_tag_id where jr.helpdesk_ticket_id = t.id and jg.name ~* '^(spam|duplicate)$'))
select x.id ticket, 'https://crm.ictglobe.co.za/web#id=' || x.id || '&model=helpdesk.ticket&view_type=form' url, x.subj subject, x.pipeline, x.grp queue_group,
 x.reseller, x.agent, x.st status,
 to_char(x.cd, 'Dy DD Mon HH24:MI') created_on, to_char(x.rd, 'Dy DD Mon HH24:MI') closed_on, to_char(x.rd, 'YYYY-MM-DD"T"HH24:MI') closed_at,
 round((extract(epoch from (x.rd - x.cd)) / 86400.0)::numeric, 1) days_to_close
from x
where x.rd >= ((now() at time zone 'Africa/Johannesburg')::date - 70)
order by x.rd desc
