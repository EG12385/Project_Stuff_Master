-- Client - Invoice lines. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number.
-- Every invoice line billed to the account in the last 12 months: invoice number, date, status, the line text, quantity and amounts (rand, excl and incl VAT).
-- annuity_item_id ties a line to its service where billing recorded it (voice usage lines usually have none). Newest first, 3,000 lines at most.
select i.number as invoice, i.date, i.status, i.category, ii.description, ii.quantity,
       round(ii.line_total_excluding / 100.0, 2) as excl, round(ii.line_total_including / 100.0, 2) as incl, ii.annuity_item_id as item_id
from invoice_items ii
join invoices i on i.id = ii.invoice_id and i.deleted_at is null
join customers c on c.id = i.customer_id and c.deleted_at is null
where c.billing_account_number = {{account}} and ii.deleted_at is null and i.date >= date_sub(curdate(), interval 12 month)
order by i.date desc, i.number desc
limit 3000
