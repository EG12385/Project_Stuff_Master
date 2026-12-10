-- Client - Ninja clients of a reseller. Database 9 (Ninja, MySQL). Read-only. {{account}} = the reseller / business partner's billing account number.
-- One row per Ninja client under that reseller (the Ninja "team" carries the same account code as billing, with or without the leading I),
-- with how many of each service the client has in Ninja. Shows where the reseller sells.
select c.id as client_id, c.company, c.account_number, c.type, c.created_at,
       coalesce(a.n, 0) as sip_accounts, coalesce(a.blocked, 0) as sip_blocked, coalesce(nu.n, 0) as numbers, coalesce(px.n, 0) as pbxs,
       coalesce(l.n, 0) as licences, coalesce(os.n, 0) as servers, coalesce(co.n, 0) as connectivity, coalesce(ho.n, 0) as hosting, coalesce(vp.n, 0) as vpns
from ninja.clients c
join ninja.teams t on t.id = c.team_id and t.deleted_at is null
left join (select client_id, count(*) n, sum(blocked) blocked from ninja.accounts where deleted_at is null group by client_id) a on a.client_id = c.id
left join (select client_id, count(*) n from ninja.numbers where deleted_at is null group by client_id) nu on nu.client_id = c.id
left join (select client_id, count(*) n from ninja.client_pbx group by client_id) px on px.client_id = c.id
left join (select client_id, count(*) n from ninja.licenses where deleted_at is null group by client_id) l on l.client_id = c.id
left join (select client_id, count(*) n from ninja.order_servers group by client_id) os on os.client_id = c.id
left join (select client_id, count(*) n from ninja.connectivity_orders where deleted_at is null group by client_id) co on co.client_id = c.id
left join (select client_id, count(*) n from ninja.hosting_orders group by client_id) ho on ho.client_id = c.id
left join (select client_id, count(*) n from ninja.vpns group by client_id) vp on vp.client_id = c.id
where c.deleted_at is null and (t.account_number = {{account}} or concat('I', t.account_number) = {{account}})
order by (coalesce(a.n,0) + coalesce(nu.n,0) + coalesce(px.n,0) + coalesce(l.n,0) + coalesce(os.n,0) + coalesce(co.n,0) + coalesce(ho.n,0) + coalesce(vp.n,0)) desc, c.company
limit 5000
