-- Client - Account header. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number (e.g. IEMI003).
-- One row: who the client is, whether it is a reseller / business partner or a direct customer (and which partner it sits under),
-- the CRM(s) linked to it in BP, and the main contact details held on the customer record.
select c.id as customer_id, c.billing_account_number as account,
       trim(replace(coalesce(nullif(trim(c.company_name), ''), c.name), concat(c.billing_account_number, ' - '), '')) as company, c.trading_as, c.type, c.account_type,
       c.parent_id, p.billing_account_number as partner_account, trim(replace(coalesce(nullif(trim(p.company_name), ''), p.name), concat(p.billing_account_number, ' - '), '')) as partner_name, p.type as partner_type,
       c.email, c.telephone, c.mobile, c.vat_number, c.registration_number, c.stop_supply, c.created_at,
       (select group_concat(distinct u.name order by u.name separator ', ') from customer_user cu join users u on u.id = cu.user_id where cu.customer_id = c.id) as crm,
       (select count(*) from customers k where k.parent_id = c.id and k.deleted_at is null) as child_count
from customers c
left join customers p on p.id = c.parent_id
where c.billing_account_number = {{account}} and c.deleted_at is null
limit 1
