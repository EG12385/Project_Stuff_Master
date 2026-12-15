-- Tickets opened and resolved, and tasks created and completed, for Channel and Direct Support: Today, Yesterday, This week (Monday start) and This month (SA time). One row per division and period.
-- Tickets: by desk. Tasks: by the staff member they are assigned to (the list in libs/support-staff.js; keep in step).
with sc(hid, division) as (values (1,'Direct'),(12,'Direct'),(216,'Direct'),(198,'Direct'),(196,'Direct'),(220,'Channel'),(224,'Channel'),(221,'Channel')),
staff(uid, division) as (values (43,'Channel'),(338,'Channel'),(335,'Channel'),(152,'Channel'),(334,'Channel'),(340,'Channel'),(295,'Channel'),(415,'Channel'),(293,'Channel'),(453,'Channel'),(464,'Channel'),(462,'Channel'),(179,'Channel'),(341,'Channel'),(286,'Channel'),(330,'Direct'),(357,'Direct'),(438,'Direct'),(432,'Direct'),(436,'Direct'),(454,'Direct'),(311,'Direct'),(313,'Direct'),(13,'Direct'),(352,'Direct'),(24,'Direct')),
n as (select (now() at time zone 'Africa/Johannesburg') s),
p as (select v.k, v.pf, v.pt, v.o from n, lateral (values
  ('today', date_trunc('day', n.s), date_trunc('day', n.s) + interval '1 day', 1),
  ('yesterday', date_trunc('day', n.s) - interval '1 day', date_trunc('day', n.s), 2),
  ('week', date_trunc('week', n.s), date_trunc('week', n.s) + interval '7 days', 3),
  ('month', date_trunc('month', n.s), date_trunc('month', n.s) + interval '1 month', 4)) v(k, pf, pt, o)),
d(division) as (values ('Channel'), ('Direct')),
tk as (select sc.division, (t.create_date + interval '2 hours') cd, (t.resolve_date + interval '2 hours') rd from helpdesk_ticket t join sc on sc.hid = t.helpdesk_id
  where t.active and t.id > (select max(id) from helpdesk_ticket) - 80000 and (t.create_date > now() - interval '45 days' or t.resolve_date > now() - interval '45 days')),
ts as (select st.division, (x.create_date + interval '2 hours') cd, (x.date_end + interval '2 hours') ed, coalesce(x.is_closed, false) closed from project_task x join staff st on st.uid = x.user_id
  where x.active and (x.create_date > now() - interval '45 days' or x.date_end > now() - interval '45 days'))
select d.division, p.k period, p.o,
 (select count(*) from tk where tk.division = d.division and tk.cd >= p.pf and tk.cd < p.pt) tickets_opened,
 (select count(*) from tk where tk.division = d.division and tk.rd >= p.pf and tk.rd < p.pt) tickets_resolved,
 (select count(*) from ts where ts.division = d.division and ts.cd >= p.pf and ts.cd < p.pt) tasks_created,
 (select count(*) from ts where ts.division = d.division and ts.closed and ts.ed >= p.pf and ts.ed < p.pt) tasks_completed
from d cross join p order by d.division, p.o
