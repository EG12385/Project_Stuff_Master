import { isAdminTier } from "./authz.js";

// "Special Permission" = fine-grained EDIT rights, set per person in Members
// (user.specialPermissions = { "<key>": true }). Section access (who can VIEW
// a section) stays in user.modules.
//
// Key format:  <tool>:<scope>[:<item>]   e.g.
//   productwheel:all                 edit everything in the Product Wheel
//   productwheel:settings            customer needs + contact details
//   productwheel:cat:connectivity    one category (and its products)
//   vetting:manage                   vetting officer: review documents, run credit checks, decide
export const SPECIAL_KEY = /^[a-z0-9-]{2,30}(:[a-z0-9_-]{1,40}){1,3}$/;

// Admin tier may do everything; everyone else needs the explicit key.
export const hasSpecial = (user, key) =>
  isAdminTier(user) || user?.specialPermissions?.[key] === true;

// Product Wheel helper: what may this user edit?
export const wheelAccess = (user) => {
  const all = hasSpecial(user, "productwheel:all");
  return {
    all,
    settings: all || hasSpecial(user, "productwheel:settings"),
    category: (slug) => all || hasSpecial(user, `productwheel:cat:${slug}`),
  };
};
