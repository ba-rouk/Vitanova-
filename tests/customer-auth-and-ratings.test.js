import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");

const [customer, server, swipe, swipeStyles, staff, dialogs, staffStyles, migrationOne, migrationTwo, migrationThree] = await Promise.all([
  read("src/customer.js"),
  read("server.js"),
  read("src/swipe-home.js"),
  read("src/swipe-home.css"),
  read("src/staff-workspace.js"),
  read("src/site-dialogs.js"),
  read("staff.css"),
  read("supabase/migrations/20261219224442_create_store_product_ratings.sql"),
  read("supabase/migrations/20261219224536_remove_rating_summary_view_and_index_rating_owners.sql"),
  read("supabase/migrations/20261219224630_add_safe_product_rating_aggregate_rpc.sql")
]);

test("customer login and registration use only the requested fields and actions", () => {
  const start = customer.indexOf('function authForm(');
  const end = customer.indexOf('function emailCodeVerificationForm(', start);
  const authForm = customer.slice(start, end);
  assert.match(authForm, /name="email" type="email"/);
  assert.match(authForm, /passwordField\("Password"/);
  assert.match(authForm, /name="username"/);
  assert.match(authForm, /name="phone"/);
  assert.match(authForm, /Continue with Google/);
  assert.match(authForm, /Create account/);
  assert.match(authForm, /Staff sign in/);
  assert.doesNotMatch(authForm, /email-code-request|Phone number or email|Phone number as login/);
  assert.match(customer, /supabase\.auth\.signUp/);
  assert.match(customer, /emailRedirectTo:/);
});

test("customer registration syncs a verified Supabase session to the secure server cookie", () => {
  assert.match(customer, /syncCustomerSession/);
  assert.match(customer, /apiFetch\("\/api\/auth\/session"/);
  assert.match(customer, /onAuthStateChange/);
  assert.match(server, /route==="\/api\/auth\/session"/);
  assert.match(server, /setSession\(res,req,session\)/);
  assert.match(server, /user\.user_metadata\?\.username/);
});

test("Google sign-in retains the existing OAuth route and its four brand colours", () => {
  assert.match(customer, /href="\/api\/auth\/google\?next=/);
  for (const colour of ["#EA4335", "#4285F4", "#FBBC05", "#34A853"]) {
    assert.ok(customer.includes(colour), "missing Google logo colour " + colour);
  }
  assert.match(server, /async function oauthStart/);
  assert.match(server, /async function oauthCallback/);
});

test("customer password fields have an accessible show/hide control", () => {
  assert.match(customer, /data-toggle-password/);
  assert.match(customer, /input\.type = show \? "text" : "password"/);
  assert.match(customer, /const eyeOff/);
  assert.match(customer, /button\.innerHTML = show \? eyeOff : eye/);
  assert.match(swipeStyles, /body\.route-auth-login \.customer-password-toggle/);
});

test("staff password fields and password prompts support visibility toggles", () => {
  assert.equal((staff.match(/data-staff-password-toggle aria-label="Show password"/g) || []).length, 4);
  assert.match(staff, /staffEyeOpen/);
  assert.match(staff, /input\.type = show \? "text" : "password"/);
  assert.match(dialogs, /vitanova-password-toggle/);
  assert.match(staffStyles, /\.staff-password-toggle/);
  assert.match(staffStyles, /\.vitanova-password-toggle/);
});

test("shared ratings enforce one customer rating per item and protect customer identity", () => {
  assert.match(migrationOne, /primary key \(product_id, user_id\)/i);
  assert.match(migrationOne, /enable row level security/i);
  assert.match(migrationOne, /to anon\s+using \(true\)/i);
  assert.match(migrationOne, /to authenticated\s+using \(\(select auth\.uid\(\)\) = user_id\)/i);
  assert.match(migrationOne, /with check \(\(select auth\.uid\(\)\) = user_id\)/i);
  assert.match(migrationTwo, /drop view if exists public\.store_product_rating_summary/i);
  assert.match(migrationTwo, /store_product_ratings_user_id_idx/i);
  assert.match(migrationThree, /security invoker/i);
  assert.match(migrationThree, /grant execute on function public\.get_store_product_rating_summary\(uuid\) to anon, authenticated/i);
});

test("server aggregates public ratings and returns only the signed-in user's own score", () => {
  assert.match(server, /async function productRatingSummary/);
  assert.match(server, /get_store_product_rating_summary/);
  assert.match(server, /store_product_ratings\?select=rating&product_id=eq\./);
  assert.match(server, /route==="\/api\/catalog\/ratings"/);
  assert.match(server, /route==="\/api\/catalog\/rating"/);
  assert.match(server, /on_conflict=product_id,user_id/);
});

test("rating picker uses the shared API and grey-to-gold star state", () => {
  assert.match(swipe, /loadProductRatingSummary/);
  assert.match(swipe, /data-user-rating/);
  assert.match(swipe, /data-rating-error/);
  assert.match(swipe, /apiFetch\("\/api\/catalog\/rating"/);
  assert.match(swipeStyles, /color:#9ca3af/);
  assert.match(swipeStyles, /color:#f4b740/);
});

test("mobile navigation is larger and Keep swiping is centered above it", () => {
  assert.match(swipeStyles, /flex-basis:54px !important/);
  assert.match(swipeStyles, /flex-basis:120px !important/);
  assert.match(swipeStyles, /grid-template-rows:48px minmax\(0,1fr\) 108px/);
  assert.match(swipeStyles, /align-self:center !important/);
});

test("login and registration remove site chrome and use the plain Google-enabled layout", () => {
  assert.match(customer, /route-auth-login/);
  assert.match(customer, /route-auth-register/);
  assert.match(swipeStyles, /body\.route-auth-login \.site-header/);
  assert.match(swipeStyles, /body\.route-auth-login \.mobile-dock/);
  assert.match(swipeStyles, /body\.route-auth-login \.customer-google-mark/);
});
