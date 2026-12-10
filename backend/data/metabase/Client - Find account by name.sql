-- Client - Find account by name. Database 2 (BP DB, MySQL). Read-only. {{name}} = part of a customer name OR of an account number.
-- Billing accounts that match, with the CRM linked to each (the customer's own CRM, else its business partner's) and the partner it sits under.
-- Used by the View button of a CRM's client list (a name without an account number) and by the division search box (find an account, highlight its CRM).
select c.billing_account_number as account,
       trim(replace(coalesce(nullif(trim(c.company_name), ''), c.name), concat(c.billing_account_number, ' - '), '')) as company, c.type,
       coalesce(
         nullif((select group_concat(distinct u.name separator ', ') from customer_user cu join users u on u.id = cu.user_id where cu.customer_id = c.id), ''),
         (select group_concat(distinct u.name separator ', ') from customer_user cu join users u on u.id = cu.user_id where cu.customer_id = c.parent_id)
       ) as crm,
       (select p.billing_account_number from customers p where p.id = c.parent_id) as partner_account
from customers c
where c.deleted_at is null and c.billing_account_number is not null and c.billing_account_number <> ''
  and (coalesce(c.company_name, '') like concat('%', {{name}}, '%') or coalesce(c.name, '') like concat('%', {{name}}, '%') or coalesce(c.trading_as, '') like concat('%', {{name}}, '%')
       or c.billing_account_number like concat('%', {{name}}, '%'))
order by (c.billing_account_number = {{name}}) desc, c.company_name
limit 20
