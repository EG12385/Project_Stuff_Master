// Read-only client for Aluxium (an Odoo system) over XML-RPC.
//
// Safety rules built in:
//  - Only READ calls are allowed. create / write / unlink and every other method
//    is refused here, so a bug in SLiM can never change or delete Aluxium data.
//  - HTTPS only (plain http is accepted for localhost, for tests).
//  - The password is never put in an error message.
//
// Settings come from backend/.env:
//   ALUXIUM_URL, ALUXIUM_DB, ALUXIUM_USERNAME, ALUXIUM_PASSWORD (an Odoo API key also works)
import xmlrpc from "xmlrpc";

// The only Odoo methods SLiM may call.
const READ_METHODS = new Set([
  "search",
  "search_count",
  "search_read",
  "read",
  "read_group",
  "fields_get",
  "check_access_rights",
]);
const MODEL_RE = /^[a-z][a-z0-9_.]*$/;
const TIMEOUT_MS = 20000;

export const aluxiumConfig = (env = process.env) => {
  const url = (env.ALUXIUM_URL || "").trim().replace(/\/+$/, "");
  let host = "";
  try { host = url ? new URL(url).hostname : ""; } catch { /* reported below */ }
  return {
    url,
    // Aluxium: the database name is usually the same as the URL's host name.
    db: (env.ALUXIUM_DB || "").trim() || host,
    username: (env.ALUXIUM_USERNAME || "").trim(),
    password: env.ALUXIUM_PASSWORD || "",
  };
};

const withTimeout = (promise, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${TIMEOUT_MS / 1000} seconds`)), TIMEOUT_MS)
    ),
  ]);

export const createAluxium = (cfg = aluxiumConfig()) => {
  let u;
  try { u = new URL(cfg.url); } catch { throw new Error("ALUXIUM_URL is empty or not a valid address"); }
  const local = ["localhost", "127.0.0.1"].includes(u.hostname);
  if (u.protocol !== "https:" && !local) {
    throw new Error("ALUXIUM_URL must start with https:// so the login is never sent in the clear");
  }

  const make = (path) => {
    const opts = { host: u.hostname, port: u.port ? Number(u.port) : u.protocol === "https:" ? 443 : 80, path };
    return u.protocol === "https:" ? xmlrpc.createSecureClient(opts) : xmlrpc.createClient(opts);
  };
  const common = make("/xmlrpc/2/common");
  const object = make("/xmlrpc/2/object");

  // Keep secrets out of anything that gets printed or logged.
  const clean = (msg) => (cfg.password ? String(msg).split(cfg.password).join("***") : String(msg));
  const rpc = (client, method, params, label) =>
    withTimeout(
      new Promise((resolve, reject) =>
        client.methodCall(method, params, (err, value) => (err ? reject(new Error(clean(err.message || err))) : resolve(value)))
      ),
      label
    );

  let uid = null;

  const login = async () => {
    uid = await rpc(common, "authenticate", [cfg.db, cfg.username, cfg.password, {}], "Login");
    if (!uid) {
      uid = null;
      throw new Error("Login refused. Check the database name, username and password or API key.");
    }
    return uid;
  };

  // The one door to the object API. Refuses anything that is not a read.
  const call = async (model, method, args = [], kwargs = {}) => {
    if (!READ_METHODS.has(method)) throw new Error(`Blocked: "${method}" is not a read-only call`);
    if (!MODEL_RE.test(model)) throw new Error(`Blocked: "${model}" is not a valid model name`);
    if (!uid) await login();
    return rpc(object, "execute_kw", [cfg.db, uid, cfg.password, model, method, args, kwargs], `${model}.${method}`);
  };

  return {
    // Needs no login: confirms the address is a working Odoo / Aluxium server.
    version: () => rpc(common, "version", [], "Version check"),
    login,
    call,
    canRead: (model) => call(model, "check_access_rights", ["read"], { raise_exception: false }),
    count: (model, domain = []) => call(model, "search_count", [domain]),
    searchRead: (model, domain = [], fields = [], opts = {}) => {
      const kwargs = { fields, limit: opts.limit ?? 80, offset: opts.offset ?? 0 };
      if (opts.order) kwargs.order = opts.order;
      return call(model, "search_read", [domain], kwargs);
    },
    // Counts per group, done inside Aluxium (no need to download every record).
    groupBy: (model, domain, fields, groupby) => call(model, "read_group", [domain, fields, groupby], { lazy: false }),
    fieldsGet: (model, attributes = ["string", "type"]) => call(model, "fields_get", [], { attributes }),
  };
};
