GRANT EXECUTE ON FUNCTION public.is_conv_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conv_mod(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conv_admin(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.conv_role(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.conv_write_policy(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_conv_member(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_conv_mod(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_conv_admin(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.conv_role(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.conv_write_policy(uuid) TO service_role;