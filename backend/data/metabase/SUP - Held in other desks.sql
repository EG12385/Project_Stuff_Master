-- Open tickets that a Support staff member holds in a desk that is NOT a Support desk (Projects, Vendor Management, Voice Ops, Debtors ...), so the page can show "Also working on tickets that belong elsewhere". SA time.
-- The staff ids are the ICTGlobe-tab staff: keep in step with the staff list in SLiM (libs/support-staff.js). division: from the list in libs/support-staff.js.
with staff(uid, division) as (values (43,'Channel'),(338,'Channel'),(335,'Channel'),(152,'Channel'),(334,'Channel'),(340,'Channel'),(295,'Channel'),(415,'Channel'),(293,'Channel'),(453,'Channel'),(464,'Channel'),(462,'Channel'),(179,'Channel'),(341,'Channel'),(286,'Channel'),(330,'Direct'),(357,'Direct'),(438,'Direct'),(432,'Direct'),(436,'Direct'),(454,'Direct'),(311,'Direct'),(313,'Direct'),(13,'Direct'),(352,'Direct'),(24,'Direct'))
select t.id ticket, 'https://crm.ictglobe.co.za/web#id=' || t.id || '&model=helpdesk.ticket&view_type=form' url, t.name subject, st.division,
 (select rp.name from res_users ru join res_partner rp on rp.id = ru.partner_id where ru.id = t.user_id) agent,
 (select case when h.name::text like '{%' then h.name::json->>'en_US' else h.name::text end from helpdesk_helpdesk h where h.id = t.helpdesk_id) desk,
 initcap(t.state) status, coalesce((select p2.name from res_partner p1 join res_partner p2 on p2.id = p1.commercial_partner_id where p1.id = t.partner_id), 'Unknown') client,
 to_char(t.create_date + interval '2 hours', 'Dy DD Mon HH24:MI') created_on, round((extract(epoch from (now() - t.create_date)) / 86400.0)::numeric, 1) age_days
from helpdesk_ticket t join staff st on st.uid = t.user_id
where t.active and t.is_open and t.helpdesk_id not in (1,12,216,198,196,220,224,221)
order by t.create_date
