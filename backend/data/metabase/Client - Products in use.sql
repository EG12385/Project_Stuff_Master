-- Client - Products in use. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number.
-- Every product line on the account's signed, active SOFs: what the customer has bought and is in use (recurring services and one-off items such as
-- hardware, installation and setup). live_items / removed_items = billing lines (annuity items) pointing at the product line, live or deleted: none
-- of either means it was never billed, only removed means billing took it off. price is rand per unit excl VAT. term_remaining = months left on the term. Newest SOF first.
select s.reference as sof, s.otp_confirmed_date as signed_on, ps.id as line_id,
       coalesce(nullif(trim(ps.description), ''), nullif(trim(ps.title), '')) as description, ps.item_code, ps.title, ps.qty, ps.term, ps.term_remaining,
       (ps.recurring = true) as recurring, round(ps.price / 100.0, 2) as price, ps.start_date,
       (select count(*) from annuity_items ai where ai.product_sof_id = ps.id and ai.deleted_at is null) as live_items,
       (select count(*) from annuity_items ai where ai.product_sof_id = ps.id and ai.deleted_at is not null) as removed_items
from product_sof ps
join sofs s on s.id = ps.sof_id and s.deleted_at is null and s.otp_confirmed = true and s.status = 'active'
join customers c on c.id = s.customer_id and c.deleted_at is null
where c.billing_account_number = {{account}} and ps.deleted_at is null
order by s.otp_confirmed_date desc, s.reference desc, ps.position, ps.id
limit 1500
