-- `traffic_daily` runs with its owner's rights, so the grants it was created
-- with let anyone holding the public key read visitor counts that `visits`
-- itself keeps closed. Only the admin dashboard and scripts/traffic.mjs read
-- it, and both use the service role.
revoke all on public.traffic_daily from public, anon, authenticated;
grant select on public.traffic_daily to service_role;
