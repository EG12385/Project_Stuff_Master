-- Every OPEN ticket in the Channel and Direct Support desks, one row per ticket (SA time). SLiM builds the cards (open, actionable, unassigned, VIP, GSD, Super Group ...) and the click-through lists from this one card.
-- Direct = Support (1), Support VIP (12), Enterprise Support (216), GSD - Services (198), SG IT Support (196). Channel = Channel Support (220), Channel Connectivity (224), MSP Support (221; MSP is a VIP reseller).
with sc(hid, division, desk, vip, kind) as (values
  (1,'Direct','Support',false,'Support'), (12,'Direct','Support VIP',true,'Support'), (216,'Direct','Enterprise Support',false,'Support'), (198,'Direct','GSD - Services',false,'GSD'), (196,'Direct','SG IT Support',false,'Super Group'),
  (220,'Channel','Channel Support',false,'Support'), (224,'Channel','Channel Connectivity',false,'Connectivity'), (221,'Channel','MSP Support',true,'Support'))
select t.id ticket, 'https://crm.ictglobe.co.za/web#id=' || t.id || '&model=helpdesk.ticket&view_type=form' url, t.name subject, sc.division, sc.desk, sc.vip is_vip, sc.kind,
 initcap(t.state) status, coalesce((select ty.name::text from helpdesk_ticket_type ty where ty.id = t.type_id), 'No priority') priority,
 coalesce((select rp.name from res_users ru join res_partner rp on rp.id = ru.partner_id where ru.id = t.user_id), 'Unassigned') agent, (t.user_id is null) unassigned,
 coalesce((select p2.name from res_partner p1 join res_partner p2 on p2.id = p1.commercial_partner_id where p1.id = t.partner_id), (select p1.name from res_partner p1 where p1.id = t.partner_id), 'Unknown') client,
 to_char(t.create_date + interval '2 hours', 'Dy DD Mon HH24:MI') created_on, round((extract(epoch from (now() - t.create_date)) / 86400.0)::numeric, 1) age_days,
 coalesce(t.x_time_since_last_update, round((extract(epoch from (now() - coalesce(t.write_date, t.create_date))) / 3600.0)::int)) hours_since_update,
 t.sla_response_state, t.sla_resolve_state, coalesce(t.x_partner_sla_type, 'None') sla_type, coalesce(t.x_escalation_flag, false) escalated,
 (t.state = 'pending') is_pending, (t.state in ('new','active')) actionable,
 exists (select 1 from mail_message m join res_users ru on ru.partner_id = m.author_id where m.model = 'helpdesk.ticket' and m.res_id = t.id and m.message_type = 'comment') staff_replied,
 exists (select 1 from project_task pt join project_project pp on pp.id = pt.project_id where pt.ticket_id = t.id and pt.active and not coalesce(pt.is_closed, false) and (pp.name::json->>'en_US') = 'Vendor') with_vendor,
 (select string_agg(g.name::text, ', ' order by g.name::text) from helpdesk_ticket_helpdesk_ticket_tag_rel r join helpdesk_ticket_tag g on g.id = r.helpdesk_ticket_tag_id where r.helpdesk_ticket_id = t.id) tags
from helpdesk_ticket t join sc on sc.hid = t.helpdesk_id
where t.active and t.is_open
order by t.create_date
