-- Client - SOF links to Aluxium. Database 4 (Odoo / Aluxium). Read-only.
-- Every order (lead) in Aluxium is named like "OR#150539 - Openserve Connectivity - SOF #032705 - IEMI003 - ...". This finds the lead of
-- each SOF number SLiM asks about ({{refs}}: SOF numbers separated by commas), so a SOF opens its Aluxium order.
select l.id as lead_id,
       substring(l.name from 'SOF #\s*([0-9]{5,6})') as sof_ref,
       substring(l.name from '^OR#([0-9]+)') as order_ref,
       l.active, l.name as order_name
from crm_lead l
where l.name ilike '%sof #%'
  and substring(l.name from 'SOF #\s*([0-9]{5,6})') = any(string_to_array({{refs}}, ','))
order by l.id desc
