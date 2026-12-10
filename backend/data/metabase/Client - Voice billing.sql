-- Client - Voice billing. Database 9 (Ninja, MySQL). Read-only. {{account}} = the billing account number (BP style, e.g. IECM001).
-- Voice billed per month through Ninja: spend (rand) and the number of DIDs, for the account itself, and for the customers of a reseller
-- (rows where the account is the reseller). Ninja keeps its own account codes (ECM001 is IECM001 in billing), so an account matches when its
-- code is the Ninja code with an I in front. The usage figure is a rand amount in cents (voice_usage). Minutes are only kept for the cycle
-- being billed (pending_voice_billings.voice_quantity), so the current cycle comes with its quantity and earlier months do not.
select date_format(vb.bill_at, '%Y-%m') as month, vb.name as customer, vb.reseller,
       round(vb.voice_usage / 100.0, 2) as spend, vb.did_usage as dids, null as quantity, 'billed' as kind
from ninja.voice_billings vb
join ninja.clients c on c.id = vb.client_id or c.id = vb.reseller_id
where concat('I', c.account_number) = {{account}} or c.account_number = {{account}}
union all
select date_format(p.bill_at, '%Y-%m') as month, p.name as customer, p.reseller_account_number as reseller,
       round(p.voice_usage / 100.0, 2) as spend, p.did_usage as dids, p.voice_quantity as quantity, 'pending' as kind
from ninja.pending_voice_billings p
where p.account_number = {{account}} or p.reseller_account_number = {{account}}
order by month desc, customer
limit 1500
