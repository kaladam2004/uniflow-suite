import { supabase } from "../src/integrations/supabase/client";

async function debug() {
  const profileId = "315b38d4-cbe1-4693-9032-6e1f531df2cf";
  const authId = "3010e6e4-291f-4e5b-bdde-3cfa959f9ac8";

  console.log("Checking students table...");
  
  const { data: byProfileId, error: err1 } = await supabase
    .from("students")
    .select("id, user_id")
    .eq("user_id", profileId)
    .maybeSingle();
    
  console.log("By ProfileID:", byProfileId, err1);

  const { data: byAuthId, error: err2 } = await supabase
    .from("students")
    .select("id, user_id")
    .eq("user_id", authId)
    .maybeSingle();

  console.log("By AuthID:", byAuthId, err2);
  
  const { data: byProfileIdReal, error: err3 } = await supabase
    .from("students")
    .select("id, user_id")
    .eq("id", profileId)
    .maybeSingle();
    
  console.log("By ProfileID as ID:", byProfileIdReal, err3);
}

debug();
