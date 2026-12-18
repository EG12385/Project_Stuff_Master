-- Client - Support tickets. Database 4 (Aluxium, Postgres). Read-only. {{client}} = one text: the billing account number, the client's name, then the names of the
-- customers recorded under it, all separated by "|"  (example: IEMI003|Example Reseller (Pty) Ltd|Customer One|Customer Two).
-- One row per support ticket of the last 400 days that was logged by the client itself (logged_by = 'Reseller') or by one of its customers (logged_by = 'Customer'), in the
-- support desks. Times are South African time (UTC + 2). SLiM filters the period (7 days, 30 days, 90 days, this year, custom) and works out what the client struggles with.
--
-- DRAFT, TO CHECK IN THE OFFICE (written without Metabase access): the match is on the client name Aluxium holds against the ticket (its company, not the contact), by
-- normalised name or by the account number in the name or subject. If Aluxium keeps the billing account number or a reseller link on the partner record, match on that instead.
with p as (select string_to_array({{client}}, '|') a),
k as (
  select lower(a[1]) acc,
         regexp_replace(regexp_replace(lower(trim(a[2])), '\(pty\)|\mltd\M|\mpty\M|\minc\M|\mcc\M', ' ', 'g'), '[^a-z0-9]+', ' ', 'g') reseller,
         coalesce((select array_agg(distinct regexp_replace(regexp_replace(lower(trim(x)), '\(pty\)|\mltd\M|\mpty\M|\minc\M|\mcc\M', ' ', 'g'), '[^a-z0-9]+', ' ', 'g'))
                   from unnest(a[3:coalesce(array_length(a, 1), 2)]) x where length(trim(x)) >= 4), array[]::text[]) custs
  from p),
sc(hid, desk) as (values (1,'Support'), (12,'Support VIP'), (216,'Enterprise Support'), (198,'GSD - Services'), (196,'SG IT Support'), (220,'Channel Support'), (224,'Channel Connectivity'), (221,'MSP Support')),
base as (
  select t.id, t.name subject, t.state, t.is_open, t.create_date, t.resolve_date, t.write_date, t.type_id, t.user_id, t.helpdesk_id, t.sla_response_state, t.sla_resolve_state,
         coalesce(cp.name, p1.name, 'Unknown') client_name,
         regexp_replace(regexp_replace(lower(trim(coalesce(cp.name, p1.name, ''))), '\(pty\)|\mltd\M|\mpty\M|\minc\M|\mcc\M', ' ', 'g'), '[^a-z0-9]+', ' ', 'g') client_norm
  from helpdesk_ticket t
  left join res_partner p1 on p1.id = t.partner_id
  left join res_partner cp on cp.id = p1.commercial_partner_id
  where t.active and t.create_date > now() - interval '400 days' and t.helpdesk_id in (select hid from sc))
select b.id ticket, 'https://crm.ictglobe.co.za/web#id=' || b.id || '&model=helpdesk.ticket&view_type=form' url, b.subject, sc.desk,
       initcap(b.state) status, b.is_open,
       coalesce((select ty.name::text from helpdesk_ticket_type ty where ty.id = b.type_id), 'No priority') priority,
       coalesce((select rp.name from res_users ru join res_partner rp on rp.id = ru.partner_id where ru.id = b.user_id), 'Unassigned') agent,
       b.client_name client,
       case when trim(b.client_norm) = trim(k.reseller) or position(k.acc in lower(b.client_name || ' ' || b.subject)) > 0 then 'Reseller' else 'Customer' end logged_by,
       to_char(b.create_date + interval '2 hours', 'YYYY-MM-DD') created,
       case when not b.is_open then to_char(coalesce(b.resolve_date, b.write_date) + interval '2 hours', 'YYYY-MM-DD') end closed,
       case when not b.is_open then round((extract(epoch from (coalesce(b.resolve_date, b.write_date) - b.create_date)) / 86400.0)::numeric, 1) end days_to_resolve,
       b.sla_response_state, b.sla_resolve_state,
       (select string_agg(g.name::text, ', ' order by g.name::text) from helpdesk_ticket_helpdesk_ticket_tag_rel r join helpdesk_ticket_tag g on g.id = r.helpdesk_ticket_tag_id where r.helpdesk_ticket_id = b.id) tags
from base b join sc on sc.hid = b.helpdesk_id cross join k
where trim(b.client_norm) = trim(k.reseller) or position(k.acc in lower(b.client_name || ' ' || b.subject)) > 0 or trim(b.client_norm) = any(k.custs)
order by b.create_date desc
limit 2000
