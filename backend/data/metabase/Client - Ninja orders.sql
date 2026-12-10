-- Client - Ninja orders. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number.
-- What the account bought through Ninja (the online portal): orders with the Ninja reference, type (SIP, SERVER, VPBX, LICENSE,
-- HOSTEDEXTENSION), status and total (rand).
select o.reference, o.ninja_reference, o.type, o.status, round(cast(o.total as decimal(18,2)) / 100.0, 2) as total, o.created_at
from orders o
join customers c on c.id = o.customer_id and c.deleted_at is null
where c.billing_account_number = {{account}} and o.deleted_at is null
order by o.created_at desc
limit 500
