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


const uploadIntent = await fetch(`${api}/api/v1/workspaces/${account.workspaces[0].id}/media/upload-intents`, {
  method: "POST",
  headers: { ...jsonHeaders, cookie },
  body: JSON.stringify({ fileName: "short.mp4", contentType: "video/mp4", sizeBytes: 1024 }),
});
assert.equal(uploadIntent.status, 201, "workspace editor should be able to prepare a signed upload");
const intentBody = await uploadIntent.json();
assert.match(intentBody.uploadUrl, /^http:\/\/localhost:9000\//);
assert.equal(intentBody.expiresInSeconds, 600);

const invalidFile = await fetch(`${api}/api/v1/workspaces/${account.workspaces[0].id}/media/upload-intents`, {
  method: "POST",
  headers: { ...jsonHeaders, cookie },
  body: JSON.stringify({ fileName: "payload.exe", contentType: "video/mp4", sizeBytes: 1024 }),
});
assert.equal(invalidFile.status, 400, "unsupported extensions must be rejected");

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

const duplicate = await fetch(`${api}/api/v1/auth/register`, {
  method: "POST",
  headers: jsonHeaders,
  body: JSON.stringify({ email, password: "correct-horse-25!", displayName: "Teste duplicado" }),
});
assert.equal(duplicate.status, 409, "duplicate email must not create another account");

const foreignOrigin = await fetch(`${api}/api/v1/auth/register`, {
  method: "POST",
  headers: { ...jsonHeaders, origin: "https://attacker.example" },
  body: JSON.stringify({ email: `foreign-${crypto.randomUUID()}@example.test`, password: "correct-horse-25!", displayName: "Origem externa" }),
});
assert.equal(foreignOrigin.status, 403, "mutations from an untrusted origin must be rejected");

const secondRegister = await fetch(`${api}/api/v1/auth/register`, {
  method: "POST",
  headers: jsonHeaders,
  body: JSON.stringify({ email: `second-${crypto.randomUUID()}@example.test`, password: "correct-horse-25!", displayName: "Segundo usuário" }),
});
assert.equal(secondRegister.status, 201);
const secondCookie = secondRegister.headers.getSetCookie().find(value => value.startsWith("mediahub_session="))?.split(";")[0];
assert.ok(secondCookie);
const otherTenant = await fetch(`${api}/api/v1/workspaces/${account.workspaces[0].id}/media/upload-intents`, {
  method: "POST",
  headers: { ...jsonHeaders, cookie: secondCookie },
  body: JSON.stringify({ fileName: "test.mp4", contentType: "video/mp4", sizeBytes: 1024 }),
});
assert.equal(otherTenant.status, 403, "a user from another workspace must not create an upload");

console.log("MediaHub auth and tenant smoke checks passed.");
