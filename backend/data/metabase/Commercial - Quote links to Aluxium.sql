-- Commercial - Quote links to Aluxium. Database 4 (Odoo / Aluxium). Read-only.
-- Every quote in Aluxium has a lead (order) named "OR#150959 Quote #033534 | BIQI046 | Company". This finds the lead of each quote
-- reference SLiM asks about ({{refs}}: the open quote numbers, separated by commas), so a quote number can open its Aluxium record.
-- The list is passed in because there are far more quote leads than a saved question may return at once.
select l.id as lead_id,
       substring(l.name from 'Quote #\s*([0-9]{5,6})') as quote_ref,
       substring(l.name from '^OR#([0-9]+)') as order_ref,
       l.active
from crm_lead l
where l.name ilike '%quote #%'
  and substring(l.name from 'Quote #\s*([0-9]{5,6})') = any(string_to_array({{refs}}, ','))
order by l.id desc
