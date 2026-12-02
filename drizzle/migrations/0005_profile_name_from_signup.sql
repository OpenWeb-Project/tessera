CREATE OR REPLACE FUNCTION public.tessera_handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles(id, display_name, avatar_url) VALUES (
    NEW.id,
    left(coalesce(nullif(trim(NEW.raw_user_meta_data->>'display_name'), ''), nullif(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(NEW.email, ''), '@', 1)), 80),
    CASE WHEN coalesce(NEW.raw_user_meta_data->>'avatar_url', '') ~ '^https://' THEN left(NEW.raw_user_meta_data->>'avatar_url', 500) ELSE '' END
  ) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.tessera_handle_new_user() FROM PUBLIC, anon, authenticated;