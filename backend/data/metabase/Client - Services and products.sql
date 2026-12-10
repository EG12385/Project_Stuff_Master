-- Client - Services and products. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number.
-- Every service billed to the account (annuity lines in BP): name, price per month (rand), quantity, term, when it went live, the SOF it
-- came from (none = not from a SOF: added in Ninja or by hand in billing), and the account's last billing date.
select ai.id as item_id, ai.product_sof_id as line_id, ai.name as service, ai.code, round(ai.price / 100.0, 2) as price, ai.quantity, ai.term, ai.live_date, ai.billing_start_date,
       s.reference as sof, (ai.product_sof_id is null) as no_sof, ai.api as via_api, a.frequency,
       (select max(cs.last_billing_date) from customer_service cs where cs.customer_id = c.id) as last_billed
from annuity_items ai
join annuities a on a.id = ai.annuity_id and a.deleted_at is null
join customers c on c.id = a.customer_id and c.deleted_at is null
left join product_sof ps on ps.id = ai.product_sof_id
left join sofs s on s.id = ps.sof_id
where c.billing_account_number = {{account}} and ai.deleted_at is null
order by ai.live_date desc
limit 1500
