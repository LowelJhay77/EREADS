-- Create trigger to handle email confirmation and create teacher record
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW 
  EXECUTE FUNCTION public.handle_auth_user_confirmed();