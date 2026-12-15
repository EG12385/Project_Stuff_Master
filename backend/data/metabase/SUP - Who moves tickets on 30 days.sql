-- Per division and person: how many times they passed a ticket on to someone else (changed "Assigned To" from a person) on tickets resolved in the last 30 days. Used for the Service controller scorecard. SA time.
with tk as (select t.id, case when t.helpdesk_id in (220,224,221) then 'Channel' else 'Direct' end division from helpdesk_ticket t
  where t.helpdesk_id in (1,12,216,198,196,220,224,221) and t.state in ('resolved','closed') and t.resolve_date > now() - interval '30 days' and t.active)
select tk.division, coalesce(rp.name, '(system)') who, count(*) moved_on, count(distinct tk.id) tickets
from tk join mail_message m on m.model = 'helpdesk.ticket' and m.res_id = tk.id join mail_tracking_value tv on tv.mail_message_id = m.id and tv.field_desc = 'Assigned To' and coalesce(tv.old_value_char, '') <> '' left join res_partner rp on rp.id = m.author_id
group by 1, 2 having count(*) >= 3 order by 1, 3 desc
