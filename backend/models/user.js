import mongoose, { Schema } from "mongoose";

const userSchema = new Schema ({
email: {
    type: String, 
    required: true,
    unique:true,
    trim:true,
    lowercase: true,
},
password: {
    type: String,
    // Optional: invited users have no password until they accept the invite.
    required: false,
    select:false,
 },
 name: { type: String, required: true, trim:true },
 role: {
   type: String,
   enum: ["superadmin", "admin", "user", "client"],
   default: "user",
 },
 // Account lifecycle: "invited" until the person sets a password, then "active".
 status: {
   type: String,
   enum: ["invited", "active", "disabled"],
   default: "active",
 },
 // Org placement (staff) — used for scoping + division assignment.
 regions: [{ type: String }],
 departments: [{ type: String }],
 title: { type: String },
 // Explicit section access grants (SuperAdmin-set): { exco: true, global: true }
 modules: { type: Object, default: {} },
 // Fine-grained EDIT rights (SuperAdmin-set), e.g. { "productwheel:cat:connectivity": true }.
 // See libs/special-permissions.js.
 specialPermissions: { type: Object, default: {} },
 // Who this person reports to (their manager). Set by a Super Admin in Members. A sales rep's page in Performance is open to
 // the rep, this manager and admins.
 reportsTo: { type: Schema.Types.ObjectId, ref: "User", default: null },
 // Clients: which projects they may view.
 authorizedProjects: [{ type: Schema.Types.ObjectId, ref: "Project" }],
 profilePicture: { type: String },
 isEmailVerified: { type: Boolean, default:false },
 lastLogin: { type: Date },
 is2FAEnabled: { type: Boolean, default:false },
 twoFAOtp: { type:String, select:false },
 twoFAOtpExpires: { type:Date, select:false },
 // Two-factor authentication with an authenticator app (TOTP). is2FAEnabled above says whether it is on. The secret is
 // stored encrypted and never leaves the server; recovery codes are stored only as hashes.
 twoFASecret: { type: String, select: false },
 twoFAPending: { type: String, select: false },          // secret shown during set-up, not active until a code is confirmed
 twoFALastStep: { type: Number, default: 0, select: false }, // last accepted time step: a code can only be used once
 twoFARecovery: { type: [String], default: [], select: false },
 twoFAEnabledAt: { type: Date },
 twoFAFails: { type: Number, default: 0, select: false },
 twoFALockedUntil: { type: Date, select: false },
 twoFALog: { type: [{ at: Date, action: String, by: String }], default: [], select: false },

},
{timestamps: true}
);

const User = mongoose.model("User", userSchema)

export default User;