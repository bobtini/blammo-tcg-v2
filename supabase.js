
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://aswtmjwurunpgaodfhmh.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_x-xkrxOwoLU3qBUNMYsizQ_1pbvvJD4";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

