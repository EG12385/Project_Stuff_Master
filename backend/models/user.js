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
 twoFAOtpExpires: { type:Date, select:false }

},
{timestamps: true}
);

const User = mongoose.model("User", userSchema)

export default User;