import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const env = fs.readFileSync('.env', 'utf-8');
const VITE_SUPABASE_URL = env.match(/VITE_SUPABASE_URL=(.*)/)[1];
const VITE_SUPABASE_ANON_KEY = env.match(/VITE_SUPABASE_ANON_KEY=(.*)/)[1];

const supabase = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY);

async function main() {
  const { data: userRoles } = await supabase.from('user_roles').select('*').eq('role', 'curator');
  const groupId = userRoles[0]?.group_id;
  console.log("Curator Group ID:", groupId);

  if (groupId) {
    const { data: schedule } = await supabase.from('schedule_lessons').select('id, weekday, subject_id, subjects(name_tg)').eq('group_id', groupId);
    console.log("Schedule lessons:", schedule);
    
    const { data: loads } = await supabase.from('teacher_loads').select('id, subject_id, subjects(name_tg)').eq('group_id', groupId);
    console.log("Teacher loads:", loads);
  }
}
main();
