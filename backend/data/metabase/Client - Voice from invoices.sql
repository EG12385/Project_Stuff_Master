-- Client - Voice from invoices. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number.
-- Voice usage as billed: the lines "Voice Calls..." / "Voice usage..." and "DID Usage..." on the account's invoices, last 24 months, one row per
-- invoice and kind. Usage is billed on a Porta invoice (invoices.is_porta_invoice, reference "<n> - Porta <date>"). Amounts in rand excl / incl VAT.
select date_format(i.date, '%Y-%m') as month, i.number as invoice, i.date, i.reference, i.status, (i.is_porta_invoice = true) as porta,
       case when ii.description like 'DID Usage%' then 'DID usage' else 'Voice calls' end as kind,
       count(*) as line_count, count(distinct ii.description) as items, sum(ii.quantity) as quantity,
       round(sum(ii.line_total_excluding) / 100.0, 2) as excl, round(sum(ii.line_total_including) / 100.0, 2) as incl
from invoice_items ii
join invoices i on i.id = ii.invoice_id and i.deleted_at is null
join customers c on c.id = i.customer_id and c.deleted_at is null
where c.billing_account_number = {{account}} and ii.deleted_at is null and i.date >= date_sub(curdate(), interval 24 month)
  and (ii.description like 'Voice Calls%' or ii.description like 'Voice usage%' or ii.description like 'DID Usage%')
group by i.id, i.number, i.date, i.reference, i.status, i.is_porta_invoice, kind
order by i.date desc, i.number desc, kind
limit 1500
