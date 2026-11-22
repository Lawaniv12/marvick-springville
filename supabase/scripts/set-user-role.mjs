import { createClient } from '@supabase/supabase-js';

const [emailArgument, roleArgument] = process.argv.slice(2);
const email = emailArgument?.trim().toLowerCase();
const allowedRoles = new Set(['admin', 'editor', 'reviewer', 'user']);

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !allowedRoles.has(roleArgument)) {
  console.error('Usage: npm run cms:set-role -- <user-email> <admin|editor|reviewer|user>');
  process.exit(2);
}

const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceRoleKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the trusted local environment.');
  process.exit(2);
}

const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
let page = 1;
let matchedUser;

while (!matchedUser) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  matchedUser = data.users.find(user => user.email?.toLowerCase() === email);
  if (matchedUser || data.users.length < 1000) break;
  page += 1;
}

if (!matchedUser) {
  console.error('No Auth user found for that email.');
  process.exit(1);
}

const { error } = await supabase.auth.admin.updateUserById(matchedUser.id, {
  app_metadata: { ...matchedUser.app_metadata, role: roleArgument },
});
if (error) throw error;
console.log(`Updated CMS role for ${email} to ${roleArgument}.`);
