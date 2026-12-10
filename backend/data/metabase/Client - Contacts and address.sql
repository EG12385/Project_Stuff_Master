-- Client - Contacts and address. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number.
-- Every contact on the account (name, number, email, which kind of contact) with the account's physical address repeated on each row.
select distinct concat_ws(' ', nullif(trim(ct.first_name), ''), nullif(trim(ct.last_name), '')) as contact,
       coalesce(nullif(trim(ct.mobile), ''), nullif(trim(ct.phone), '')) as number, ct.email,
       ct.type_sales, ct.type_technical, ct.type_financial, ct.receives_invoices,
       (select concat_ws(', ', nullif(a.line1, ''), nullif(a.line2, ''), nullif(a.line3, ''), nullif(a.line4, ''), nullif(a.line5, ''), nullif(a.line6, ''))
          from addresses a where a.customer_id = c.id order by (a.type = 'physical') desc, a.id limit 1) as address
from customers c
left join contacts ct on ct.customer_id = c.id and ct.deleted_at is null
where c.billing_account_number = {{account}} and c.deleted_at is null
order by ct.id
