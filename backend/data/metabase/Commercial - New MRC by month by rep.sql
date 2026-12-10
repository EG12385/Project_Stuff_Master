-- Commercial - New MRC by month by rep. Database 2 (Commercial / MySQL). Read-only.
-- New-service MRC signed (SOFs) or ordered (Ninja) in each of the last 14 months, per sales rep. Same rules as "Commercial - Rep leaderboard" (444),
-- so a month here equals that rep's new MRC in the leaderboard for the same month. Built for the quarterly view on the SLiM Commercial pages.
with m as (select cast(date_format(curdate() - interval 13 month,'%Y-%m-01') as date) ms),
sl as (
select coalesce(nullif(trim(u.name),''),'(no rep)') rep, date_format(s.otp_confirmed_date,'%Y-%m-01') mth, cast(ps.price*ps.qty as double)/100.0 val
from m join sofs s on s.otp_confirmed_date>=m.ms left join users u on s.user_id=u.id join product_sof ps on ps.sof_id=s.id and ps.deleted_at is null
where s.otp_confirmed=true and s.deleted_at is null and s.status='active' and ps.recurring and coalesce(nullif(trim(ps.annuity_type),''),'new_service')='new_service'
union all
select coalesce(nullif(trim(u.name),''),'(no rep)'), date_format(o.created_at,'%Y-%m-01'), cast(o.total as double)/100.0
from m join orders o on o.created_at>=m.ms left join customer_user cu on cu.customer_id=o.customer_id left join users u on u.id=cu.user_id
where o.type<>'LICENSE')
select mth month_start, rep, round(sum(val),2) new_mrc
from sl
where rep not in ('Marlene Pretorius','Amanda du Plessis','Nicolina Bouwer','Steven Swanepoel','Tumelo Mokhomola','(no rep)')
group by mth, rep
order by mth, rep
