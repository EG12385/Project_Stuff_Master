-- How tickets resolved in the last 30 days were passed on, per division (Channel = desks 220, 224, 221; Direct = 1, 12, 216, 198, 196). One row per division. SA time.
-- reassigns = changes of "Assigned To" that replaced a person (the bot's first assignment does not count). first_reply_h = hours to the first reply by a staff member.
-- response_sla_pct / resolve_sla_pct = share of resolved tickets on customers with an SLA contract that were not out of SLA.
with tk as (select t.id, t.user_id final_user, t.create_date, coalesce(t.x_partner_sla_type, 'None') sla_type, t.sla_response_state rs, t.sla_resolve_state vs,
  case when t.helpdesk_id in (220,224,221) then 'Channel' else 'Direct' end division
  from helpdesk_ticket t where t.helpdesk_id in (1,12,216,198,196,220,224,221) and t.state in ('resolved','closed') and t.resolve_date > now() - interval '30 days' and t.active),
ev as (select tk.id, m.date, tv.old_value_char o, tv.new_value_char nw from tk join mail_message m on m.model = 'helpdesk.ticket' and m.res_id = tk.id join mail_tracking_value tv on tv.mail_message_id = m.id and tv.field_desc = 'Assigned To'),
per as (select tk.id, tk.division, tk.sla_type, tk.rs, tk.vs,
  (select count(*) from ev where ev.id = tk.id and coalesce(ev.o, '') <> '') reassigns,
  (select min(extract(epoch from (m.date - tk.create_date)) / 3600.0) from mail_message m join res_users ru on ru.partner_id = m.author_id where m.model = 'helpdesk.ticket' and m.res_id = tk.id and m.message_type = 'comment' and m.date >= tk.create_date) first_reply_h,
  (select ev.nw from ev where ev.id = tk.id order by ev.date limit 1) first_assignee,
  (select rp.name from res_users ru join res_partner rp on rp.id = ru.partner_id where ru.id = tk.final_user) resolver
 from tk)
select division, count(*) tickets, round(avg(reassigns)::numeric, 1) avg_reassigns,
 round(100.0 * count(*) filter (where reassigns = 0) / count(*))::int pct_never_reassigned,
 round(100.0 * count(*) filter (where first_assignee = resolver) / count(*))::int pct_resolved_by_first,
 round((percentile_cont(0.5) within group (order by first_reply_h))::numeric, 1) median_first_reply_h,
 round(100.0 * count(*) filter (where first_reply_h <= 1) / count(*))::int pct_reply_within_1h,
 round(100.0 * count(*) filter (where sla_type = 'SLA' and rs <> 'out_sla') / nullif(count(*) filter (where sla_type = 'SLA'), 0), 1) response_sla_pct,
 round(100.0 * count(*) filter (where sla_type = 'SLA' and vs <> 'out_sla') / nullif(count(*) filter (where sla_type = 'SLA'), 0), 1) resolve_sla_pct,
 count(*) filter (where sla_type = 'SLA') sla_tickets
from per group by division order by division
