-- Client - SOFs with terms. Database 2 (BP DB, MySQL). Read-only. {{account}} = the billing account number.
-- Every signed (active) SOF of the account with its recurring product lines: the shortest and longest term left, the term, what it is
-- worth per month (rand) and when the term ends. SLiM sorts these soonest expiry first and adds the Aluxium order (OR#) from the SOF number.
select s.reference as sof, s.otp_confirmed_date as signed_on, s.status,
       group_concat(distinct coalesce(nullif(trim(ps.description), ''), nullif(trim(ps.title), '')) order by ps.id separator ' | ') as product,
       max(ps.term) as term, min(ps.term_remaining) as months_left,
       round(sum(case when ps.recurring then ps.price * ps.qty else 0 end) / 100.0, 2) as mrc,
       max(ps.start_date) as start_date
from sofs s
join customers c on c.id = s.customer_id
left join product_sof ps on ps.sof_id = s.id and ps.deleted_at is null and ps.recurring
where c.billing_account_number = {{account}} and c.deleted_at is null and s.deleted_at is null
  and s.otp_confirmed = true and s.status = 'active'
group by s.id, s.reference, s.otp_confirmed_date, s.status
order by s.otp_confirmed_date desc
limit 400
