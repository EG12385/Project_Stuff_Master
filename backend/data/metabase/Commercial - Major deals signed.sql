-- Commercial - Major deals signed. Database 2 (BP DB, MySQL). Read-only. No settings.
-- Every SOF signed (OTP confirmed) in the last 14 days with what it is worth, so SLiM can tell the CRM's manager about a major deal. SLiM decides what is "major"
-- (libs/major-deals.js, R200 000 or more of any of the three values below) and tells each SOF only once.
--   mrc      = recurring lines per month (rand, excl VAT)         nrc      = once-off lines (rand, excl VAT)
--   contract = recurring lines x their term in months (rand), a month-to-month line counting as 1 month
-- DRAFT: written without Metabase access, to be checked in the office against a SOF you know (price is stored in cents, as in "Client - SOFs with terms").
select s.id as sof_id, s.reference as sof, s.otp_confirmed_date as signed_on, c.billing_account_number as account,
       trim(replace(coalesce(nullif(trim(c.company_name), ''), c.name), concat(c.billing_account_number, ' - '), '')) as company,
       coalesce(nullif(trim(u.name), ''), '(no rep)') as rep,
       round(sum(case when ps.recurring then ps.price * ps.qty else 0 end) / 100.0, 2) as mrc,
       round(sum(case when ps.recurring then 0 else ps.price * ps.qty end) / 100.0, 2) as nrc,
       max(case when ps.recurring then coalesce(ps.term, 0) else 0 end) as term,
       round(sum(case when ps.recurring then ps.price * ps.qty * greatest(coalesce(ps.term, 1), 1) else 0 end) / 100.0, 2) as contract
from sofs s
join customers c on c.id = s.customer_id and c.deleted_at is null
left join users u on u.id = s.user_id
left join product_sof ps on ps.sof_id = s.id and ps.deleted_at is null
where s.otp_confirmed = true and s.deleted_at is null and s.status = 'active' and s.otp_confirmed_date >= date_sub(curdate(), interval 14 day)
group by s.id, s.reference, s.otp_confirmed_date, c.billing_account_number, c.company_name, c.name, u.name
order by s.otp_confirmed_date desc, s.id desc
limit 500
