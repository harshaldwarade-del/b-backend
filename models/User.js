const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    businessName: { type: String },
    gstin: { type: String },
    pan: { type: String },
    phone: { type: String },
    address: { type: String },
    city: { type: String },
    state: { type: String },
    pincode: { type: String },
    logo: { type: String },
    logoUrl: { type: String },
    bankName: { type: String },
    bankAccountNo: { type: String },
    bankIfsc: { type: String },
    bankBranch: { type: String },
    upiId: { type: String },
    invoicePrefix: { type: String, default: "INV" },
    invoiceNextNumber: { type: Number, default: 1 },
    quotationNextNumber: { type: Number, default: 1 },
    proformaNextNumber: { type: Number, default: 1 },
    purchaseOrderNextNumber: { type: Number, default: 1 },
    purchaseBillNextNumber: { type: Number, default: 1 },
    deliveryChallanNextNumber: { type: Number, default: 1 },
    creditNoteNextNumber: { type: Number, default: 1 },
    debitNoteNextNumber: { type: Number, default: 1 },
    quotationPrefix: { type: String, default: "QUO" },
    quotationNextNumber: { type: Number, default: 1 },
    proformaPrefix: { type: String, default: "PRO" },
    proformaNextNumber: { type: Number, default: 1 },
    currency: { type: String, default: "INR" },
    termsConditions: { type: String },
    signature: { type: String },
    purchaseOrderPrefix: { type: String, default: "PO" },
    purchaseBillPrefix: { type: String, default: "PB" },
    deliveryChallanPrefix: { type: String, default: "DC" },
    creditNotePrefix: { type: String, default: "CN" },
    debitNotePrefix: { type: String, default: "DN" },
    defaultTerms: { type: String },
    defaultNotes: { type: String },
    invoiceFooter: { type: String },
    dateFormat: { type: String, default: "DD/MM/YYYY" },
    logoUrl: { type: String },
    ownerName: { type: String },
  },
  { timestamps: true },
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.matchPassword = async function (password) {
  return bcrypt.compare(password, this.password);
};

module.exports = mongoose.model("User", userSchema);
