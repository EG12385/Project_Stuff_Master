-- Who generated the Channel and Direct Support tickets in the last 30 days, busiest first. The customer is the first part of the ticket subject ("Customer | issue | contact"), because the logged-by person is often a staff member.
-- Also gives the reseller most often on those tickets, what is still open and the most common tag. Internal tickets and customers with fewer than 3 tickets are left out. SA time.
with sc(hid, division) as (values (1,'Direct'),(12,'Direct'),(216,'Direct'),(198,'Direct'),(196,'Direct'),(220,'Channel'),(224,'Channel'),(221,'Channel')),
b as (select sc.division, t.id, t.is_open, initcap(regexp_replace(trim(split_part(t.name, '|', 1)), '^vip\s*-\s*', '', 'i')) customer,
   coalesce((select p2.name from res_partner p1 join res_partner p2 on p2.id = p1.commercial_partner_id where p1.id = t.partner_id), 'Unknown') partner,
   (select g.name::text from helpdesk_ticket_helpdesk_ticket_tag_rel r join helpdesk_ticket_tag g on g.id = r.helpdesk_ticket_tag_id where r.helpdesk_ticket_id = t.id order by g.id limit 1) tag
 from helpdesk_ticket t join sc on sc.hid = t.helpdesk_id where t.active and t.create_date > now() - interval '30 days')
select b.division, b.customer client, count(*) tickets_30d, count(*) filter (where b.is_open) open_now,
 mode() within group (order by b.partner) top_reseller, mode() within group (order by b.tag) top_tag
from b where b.customer <> '' and b.customer !~* '^(internal|ictglobe)$' and length(b.customer) < 60
group by b.division, b.customer having count(*) >= 3 order by b.division, tickets_30d desc limit 80
