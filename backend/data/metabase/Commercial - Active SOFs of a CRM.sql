-- Commercial - Active SOFs of a CRM. Database 2 (BP DB, MySQL). Read-only. {{name}} = the CRM's name as in BP (e.g. Jason Myburgh).
-- Every signed (active) SOF of the customers linked to that CRM: SOF number, company, customer type, when it was signed, the shortest term left
-- on its recurring lines (empty = month to month) and what it is worth per month (rand). Same people as the client list (question 554).
select s.reference as sof,
       trim(replace(coalesce(nullif(trim(c.company_name), ''), c.name), concat(c.billing_account_number, ' - '), '')) as company,
       c.billing_account_number as account, c.type, s.otp_confirmed_date as signed_on,
       min(case when ps.recurring and ps.term > 1 then ps.term_remaining end) as months_left,
       round(sum(case when ps.recurring then ps.price * ps.qty else 0 end) / 100.0, 2) as mrc
from users u
join customer_user cu on cu.user_id = u.id
join customers c on c.id = cu.customer_id and c.deleted_at is null
join sofs s on s.customer_id = c.id and s.deleted_at is null and s.otp_confirmed = true and s.status = 'active'
left join product_sof ps on ps.sof_id = s.id and ps.deleted_at is null
where u.name = {{name}}
group by s.id, s.reference, c.id, c.company_name, c.name, c.billing_account_number, c.type, s.otp_confirmed_date
order by s.otp_confirmed_date desc
limit 1800
