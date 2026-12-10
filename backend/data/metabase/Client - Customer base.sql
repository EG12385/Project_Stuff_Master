-- Client - Customer base. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number of a reseller / business partner.
-- The customers that sit under the account (customers.parent_id), with their own account number, how many signed SOFs and billed
-- services each has, and when each was last billed. Empty for a direct customer or a reseller with no customers under it in BP.
select k.billing_account_number as account,
       trim(replace(coalesce(nullif(trim(k.company_name), ''), k.name), concat(k.billing_account_number, ' - '), '')) as company,
       k.type, k.created_at, k.stop_supply,
       (select count(*) from sofs s where s.customer_id = k.id and s.deleted_at is null and s.otp_confirmed = true and s.status = 'active') as active_sofs,
       (select count(*) from annuity_items ai join annuities a on a.id = ai.annuity_id where a.customer_id = k.id and ai.deleted_at is null and a.deleted_at is null) as services,
       (select max(cs.last_billing_date) from customer_service cs where cs.customer_id = k.id) as last_billed
from customers k
join customers p on p.id = k.parent_id
where p.billing_account_number = {{account}} and p.deleted_at is null and k.deleted_at is null
order by active_sofs desc, company
limit 1500
