-- Open tasks (order configuration, connectivity, vendor ...) assigned to Support staff, one row per task, oldest first (SA time). Division comes from the staff member's team: from the Support staff list (keep in step with libs/support-staff.js).
-- A task is "overdue" when its deadline has passed; "vendor" when it sits in the Vendor project.
with staff(uid, division) as (values (43,'Channel'),(338,'Channel'),(335,'Channel'),(152,'Channel'),(334,'Channel'),(340,'Channel'),(295,'Channel'),(415,'Channel'),(293,'Channel'),(453,'Channel'),(464,'Channel'),(462,'Channel'),(179,'Channel'),(341,'Channel'),(286,'Channel'),(330,'Direct'),(357,'Direct'),(438,'Direct'),(432,'Direct'),(436,'Direct'),(454,'Direct'),(311,'Direct'),(313,'Direct'),(13,'Direct'),(352,'Direct'),(24,'Direct'))
select x.id task, 'https://crm.ictglobe.co.za/web#id=' || x.id || '&model=project.task&view_type=form' url, x.name title, st.division,
 (select rp.name from res_users ru join res_partner rp on rp.id = ru.partner_id where ru.id = x.user_id) agent,
 coalesce(pp.name::json->>'en_US', pp.name::text) project, coalesce(sg.name::json->>'en_US', sg.name::text) stage,
 (coalesce(pp.name::json->>'en_US', '') = 'Vendor') is_vendor, (x.date_deadline is not null and x.date_deadline < now()) overdue,
 to_char(coalesce(x.date_assign, x.create_date) + interval '2 hours', 'Dy DD Mon HH24:MI') assigned_on, round((extract(epoch from (now() - coalesce(x.date_assign, x.create_date))) / 86400.0)::numeric, 1) age_days,
 x.ticket_id, case when x.ticket_id is not null then 'https://crm.ictglobe.co.za/web#id=' || x.ticket_id || '&model=helpdesk.ticket&view_type=form' end ticket_url
from project_task x join staff st on st.uid = x.user_id join project_project pp on pp.id = x.project_id left join project_task_type sg on sg.id = x.stage_id
where x.active and not coalesce(x.is_closed, false) and not coalesce(sg.fold, false)
order by coalesce(x.date_assign, x.create_date)
