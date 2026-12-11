-- Commercial - Clients of a CRM. Database 2 (BP DB, MySQL). Read-only. {{name}} = the CRM's name as in BP (e.g. Jason Myburgh).
-- Every billing customer linked to that CRM: account, company, type, the partner it sits under, active or stopped, when it was last billed,
-- and which of the six service groups it has billed lines for (connectivity, voice, cloud, software, hardware, support; from the line names).
select c.billing_account_number as account,
       trim(replace(coalesce(nullif(trim(c.company_name), ''), c.name), concat(c.billing_account_number, ' - '), '')) as company,
       c.type, p.billing_account_number as partner_account,
       trim(replace(coalesce(nullif(trim(p.company_name), ''), p.name), concat(p.billing_account_number, ' - '), '')) as partner_name,
       coalesce(c.stop_supply, 0) as stop_supply, c.created_at,
       (select max(cs.last_billing_date) from customer_service cs where cs.customer_id = c.id) as last_billed,
       case when coalesce(c.stop_supply, 0) = 0 and (f.customer_id is not null or exists(select 1 from sofs s where s.customer_id = c.id and s.deleted_at is null and s.otp_confirmed = true and s.status = 'active')) then 1 else 0 end as active,
       coalesce(f.conn, 0) as conn, coalesce(f.voice, 0) as voice, coalesce(f.cloud, 0) as cloud, coalesce(f.software, 0) as software, coalesce(f.hardware, 0) as hardware, coalesce(f.support, 0) as support
from users u
join customer_user cu on cu.user_id = u.id
join customers c on c.id = cu.customer_id and c.deleted_at is null and coalesce(c.billing_account_number, '') <> ''
left join customers p on p.id = c.parent_id
left join (
  select a.customer_id,
         max(lower(ai.name) regexp 'fibre|fiber|ftth|fttb|broadband|lte|wireless|mbps|openserve|frogfoot|vumatel|octotel|dfa|layer [23]|radius|ip block|connectivity') as conn,
         max(lower(ai.name) regexp 'voice|sip|did|pbx|3cx|vodia|extension|trunk|calling|callvault') as voice,
         max(lower(ai.name) regexp 'vps|hosting|server|cloud|backup|storage|colo') as cloud,
         max(lower(ai.name) regexp 'licen[cs]e|microsoft|365|exchange|m365|csp|mailbox|software|domain') as software,
         max(lower(ai.name) regexp 'router|switch|mikrotik|ubiquiti|handset|antenna|modem|hardware|firewall|rental') as hardware,
         max(lower(ai.name) regexp 'sla|support|managed|monitor|rms') as support
  from annuities a join annuity_items ai on ai.annuity_id = a.id and ai.deleted_at is null
  where a.deleted_at is null group by a.customer_id
) f on f.customer_id = c.id
where u.name = {{name}}
order by active desc, company
limit 1800
