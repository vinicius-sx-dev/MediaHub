import assert from "node:assert/strict";

const api = process.env.API_URL ?? "http://localhost:4000";
const origin = process.env.APP_URL ?? "http://localhost:3000";
const email = `mediahub-${crypto.randomUUID()}@example.test`;
const jsonHeaders = { "content-type": "application/json", origin };

const register = await fetch(`${api}/api/v1/auth/register`, {
  method: "POST",
  headers: jsonHeaders,
  body: JSON.stringify({ email, password: "correct-horse-25!", displayName: "Teste MediaHub" }),
});
assert.equal(register.status, 201, "registration should create an account");
const cookie = register.headers.getSetCookie().find(value => value.startsWith("mediahub_session="))?.split(";")[0];
assert.ok(cookie, "registration should issue a session cookie");

const me = await fetch(`${api}/api/v1/auth/me`, { headers: { cookie } });
assert.equal(me.status, 200, "session should resolve to current user");
const account = await me.json();
assert.equal(account.workspaces.length, 1);
assert.equal(account.workspaces[0].role, "OWNER");

const workspace = await fetch(`${api}/api/v1/workspaces`, {
  method: "POST",
  headers: { ...jsonHeaders, cookie },
  body: JSON.stringify({ name: "Canal de teste", timezone: "America/Sao_Paulo" }),
});
assert.equal(workspace.status, 201, "authenticated user should create a workspace");

const logout = await fetch(`${api}/api/v1/auth/logout`, {
  method: "POST",
  headers: { origin, cookie },
});
assert.equal(logout.status, 204);
const revoked = await fetch(`${api}/api/v1/auth/me`, { headers: { cookie } });
assert.equal(revoked.status, 401, "revoked session must no longer authenticate");

const wrongPassword = await fetch(`${api}/api/v1/auth/login`, {
  method: "POST",
  headers: jsonHeaders,
  body: JSON.stringify({ email, password: "wrong-password" }),
});
assert.equal(wrongPassword.status, 401);
console.log("MediaHub auth smoke checks passed.");
