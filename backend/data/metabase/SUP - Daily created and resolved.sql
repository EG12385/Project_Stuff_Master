-- Tickets created and resolved per day for the last 30 days (SA time), per division (Channel = desks 220, 224, 221; Direct = 1, 12, 216, 198, 196).
with sc(hid, division) as (values (1,'Direct'),(12,'Direct'),(216,'Direct'),(198,'Direct'),(196,'Direct'),(220,'Channel'),(224,'Channel'),(221,'Channel')),
days as (select g::date d from generate_series((now() at time zone 'Africa/Johannesburg')::date - 29, (now() at time zone 'Africa/Johannesburg')::date, interval '1 day') g),
tk as (select sc.division, ((t.create_date + interval '2 hours'))::date cd, ((t.resolve_date + interval '2 hours'))::date rd from helpdesk_ticket t join sc on sc.hid = t.helpdesk_id
  where t.active and t.id > (select max(id) from helpdesk_ticket) - 80000 and (t.create_date > now() - interval '32 days' or t.resolve_date > now() - interval '32 days'))
select dv.division, to_char(days.d, 'DD Mon') day_label, to_char(days.d, 'YYYY-MM-DD') d,
 (select count(*) from tk where tk.division = dv.division and tk.cd = days.d) created, (select count(*) from tk where tk.division = dv.division and tk.rd = days.d) resolved
from days cross join (values ('Channel'), ('Direct')) dv(division) order by dv.division, days.d
