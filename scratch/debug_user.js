
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

async function checkUser() {
  const { data: { users } } = await supabase.auth.admin.listUsers();
  const daler = users.find(u => u.email?.includes('daler') || u.user_metadata?.full_name?.includes('Далер'));
  
  if (daler) {
    console.log("User found:", daler.id, daler.email);
    const { data: roles } = await supabase.from('user_roles').select('*').eq('user_id', daler.id);
    console.log("Roles:", JSON.stringify(roles, null, 2));
  } else {
    console.log("User not found");
  }
}

checkUser();
