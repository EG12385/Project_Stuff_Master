-- DRAFT for review. Question 446 "Commercial - Daily new MRC vs pace" with a `branch` column added so each Commercial page shows its own branch.
-- Nothing here has been saved in Metabase. Dry-run checked read-only on 2026-12-09.
-- Paste over the question's query when approved. Only changes: the branch column, grouping by branch, and the per-branch target for the pace.
with p as (select cast(date_format(curdate() - interval {{period}} month,'%Y-%m-01') as date) ms),
pp as (select ms, ms + interval 1 month me, day(last_day(ms)) dim, case when ms = cast(date_format(curdate(),'%Y-%m-01') as date) then day(curdate()) else day(last_day(ms)) end del from p),
ro as (select 'Nadine Winterbach' rep,'Northern' br,50000 tgt union all select 'Chantelle Linford','Northern',50000 union all select 'John Botha','Northern',50000 union all select 'Carmen Furstenburg','Northern',50000 union all select 'Wayne Binder','Northern',null
 union all select 'Eugene van der Walt','Winelands',50000 union all select 'Jason Myburgh','Winelands',50000 union all select 'Abri Marais','Winelands',null union all select 'Phil Cronje','Winelands',50000 union all select 'Lauren Cornelius','Winelands',50000
 union all select 'Joe Joubert','Enterprise',25000 union all select 'Melissa Hattingh','Other',null union all select 'Owen Stanley','Other',null),
sl as (
select 'SOF' src, coalesce(nullif(trim(u.name),''),'(no rep)') rep, s.reference ref, case when ps.recurring then 'MRC' else 'NRC' end typ, coalesce(nullif(trim(ps.annuity_type),''),'new_service') at, cast(ps.price*ps.qty as double)/100.0 val, date(s.otp_confirmed_date) d
from pp join sofs s on s.otp_confirmed_date>=pp.ms and s.otp_confirmed_date<pp.me left join users u on s.user_id=u.id join product_sof ps on ps.sof_id=s.id and ps.deleted_at is null
where s.otp_confirmed=true and s.deleted_at is null and s.status='active'
union all
select 'Ninja', coalesce(nullif(trim(u.name),''),'(no rep)'), concat('NJ',o.id), 'MRC','new_service', cast(o.total as double)/100.0, date(o.created_at)
from pp join orders o on o.created_at>=pp.ms and o.created_at<pp.me left join customer_user cu on cu.customer_id=o.customer_id left join users u on u.id=cu.user_id
where o.type<>'LICENSE'),
f as (select sl.*, coalesce(ro.br,'Other') br, ro.tgt, ro.rep is null and sl.rep<>'(no rep)' off_roster from sl left join ro on ro.rep=sl.rep
 where sl.rep not in ('Marlene Pretorius','Amanda du Plessis','Nicolina Bouwer','Steven Swanepoel','Tumelo Mokhomola'))
, t as (select br, sum(tgt) tt from ro group by br), dd as (select pp.ms + interval n.i day d from pp join (select a.i+10*b.i i from (select 0 i union all select 1 union all select 2 union all select 3 union all select 4 union all select 5 union all select 6 union all select 7 union all select 8 union all select 9) a, (select 0 i union all select 1 union all select 2 union all select 3) b) n on n.i < pp.del),
x as (select b.br, dd.d, coalesce(sum(case when f.typ='MRC' and f.at='new_service' and f.src='SOF' then f.val end),0) s, coalesce(sum(case when f.typ='MRC' and f.at='new_service' and f.src='Ninja' then f.val end),0) nj, coalesce(sum(case when f.typ='MRC' and f.at='new_service' and f.tgt is not null then f.val end),0) tv from dd cross join (select 'Northern' br union all select 'Winelands' union all select 'Enterprise' union all select 'Other') b left join f on f.d=dd.d and f.br=b.br group by b.br, dd.d)
select x.br branch, date_format(x.d,'%d %b') day, round(x.s,2) new_mrc_sof, round(x.nj,2) new_mrc_ninja, round(x.s+x.nj,2) new_mrc, round(sum(x.s+x.nj) over (partition by x.br order by x.d),2) cumulative_new_mrc, round(sum(x.tv) over (partition by x.br order by x.d),2) cumulative_vs_target, round(coalesce(t.tt,0)*day(x.d)/pp.dim,2) target_pace
from x cross join pp left join t on t.br = x.br order by x.br, x.d
