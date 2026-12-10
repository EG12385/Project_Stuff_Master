-- Client - Ninja account search. Database 9 (Ninja, MySQL). Read-only. {{name}} = part of a company name or Ninja account code.
-- Finds Ninja clients so a CRM can link a billing account to its Ninja account (voice billing). Shows how many months of voice billing each has.
select c.account_number, c.company,
       (select count(*) from ninja.voice_billings vb where vb.client_id = c.id) as voice_months,
       (select count(*) from ninja.voice_billings vb where vb.reseller_id = c.id) as customers_billed
from ninja.clients c
where c.deleted_at is null and (c.company like concat('%', {{name}}, '%') or c.account_number like concat('%', {{name}}, '%'))
order by voice_months desc, customers_billed desc, c.company
limit 20
