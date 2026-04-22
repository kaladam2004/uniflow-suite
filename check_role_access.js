import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://nswmzmrfripnoaoktcus.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zd216bXJmcmlwbm9hb2t0Y3VzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY1ODcwOTUsImV4cCI6MjA5MjE2MzA5NX0.BpHjGwNoqnFPP-8wZWuTYHe07DqWRyXdL1TJbRviy1o';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

async function checkRoleAccess() {
  const { data, error } = await supabase
    .from('ai_role_access')
    .select('*');

  if (error) {
    console.error('Error fetching role access:', error);
    return;
  }

  console.log('Role Access Config:', data);
}

checkRoleAccess();