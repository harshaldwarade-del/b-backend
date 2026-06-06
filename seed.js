/**
 * InvoicePro — Seed Script
 * ========================
 * Creates a demo account with realistic Indian business data:
 *   - 1 demo user (business owner)
 *   - 8 clients
 *   - 5 vendors
 *   - 15 items (products + services)
 *   - 20 sales invoices (various statuses, spread across 6 months)
 *   - 5 quotations
 *   - 4 purchase bills
 *   - 3 expenses per category (18 total)
 *   - 2 credit notes
 *
 * Usage:
 *   cd server
 *   node seed.js
 *
 * Login after seeding:
 *   Email:    demo@invoicepro.in
 *   Password: Demo@1234
 */

require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("./models/User");
const Client = require("./models/Client");
const Vendor = require("./models/Vendor");
const Item = require("./models/Item");
const Invoice = require("./models/Invoice");
const Expense = require("./models/Expense");

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/invoiceapp";

// ─── Helpers ────────────────────────────────────────────────────────────────

const daysAgo = (n) => new Date(Date.now() - n * 86400000);
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[rand(0, arr.length - 1)];

function calcLineItem(li) {
  const amount = li.quantity * li.rate;
  const discAmt =
    li.discountType === "percent" ? (amount * li.discount) / 100 : li.discount;
  const taxable = amount - discAmt;
  const isIGST = li.taxType === "IGST";
  const cgst = isIGST ? 0 : (taxable * li.taxRate) / 200;
  const sgst = isIGST ? 0 : (taxable * li.taxRate) / 200;
  const igst = isIGST ? (taxable * li.taxRate) / 100 : 0;
  return {
    ...li,
    amount: taxable,
    cgst,
    sgst,
    igst,
    cess: 0,
    totalAmount: taxable + cgst + sgst + igst,
  };
}

function buildInvoice(overrides, lineItemDefs) {
  const isInterstate = overrides.isInterstate || false;
  const items = lineItemDefs.map((li) =>
    calcLineItem({ ...li, taxType: isInterstate ? "IGST" : "GST" }),
  );
  const subtotal = items.reduce((s, i) => s + i.amount, 0);
  const totalCgst = items.reduce((s, i) => s + i.cgst, 0);
  const totalSgst = items.reduce((s, i) => s + i.sgst, 0);
  const totalIgst = items.reduce((s, i) => s + i.igst, 0);
  const totalTax = totalCgst + totalSgst + totalIgst;
  const shipping = overrides.shippingCharges || 0;
  const other = overrides.otherCharges || 0;
  const totalAmount = Math.round(subtotal + totalTax + shipping + other);
  const amountPaid = overrides.amountPaid ?? totalAmount;
  const balanceDue = totalAmount - amountPaid;
  const status =
    overrides.status ||
    (balanceDue <= 0 ? "paid" : balanceDue < totalAmount ? "partial" : "sent");

  return {
    ...overrides,
    lineItems: items,
    subtotal,
    totalCgst,
    totalSgst,
    totalIgst,
    totalTax,
    totalAmount,
    amountPaid,
    balanceDue,
    totalDiscount: 0,
    status,
    currency: "INR",
    isInterstate,
    template: "classic",
  };
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log("✅  Connected to MongoDB:", MONGO_URI);

  // ── Wipe existing demo data ──
  const existing = await User.findOne({ email: "demo@invoicepro.in" });
  if (existing) {
    const uid = existing._id;
    await Promise.all([
      Client.deleteMany({ user: uid }),
      Vendor.deleteMany({ user: uid }),
      Item.deleteMany({ user: uid }),
      Invoice.deleteMany({ user: uid }),
      Expense.deleteMany({ user: uid }),
      User.deleteOne({ _id: uid }),
    ]);
    console.log("🗑   Cleared old demo data");
  }

  // ── User ──────────────────────────────────────────────────────────────────
  const password = "Demo@1234";
  const user = await User.create({
    name: "Rajesh Kumar",
    email: "demo@invoicepro.in",
    password,
    businessName: "TechNova Solutions Pvt. Ltd.",
    gstin: "27AABCT1332L1ZX",
    pan: "AABCT1332L",
    phone: "+91 98765 43210",
    address: "304, Sai Chambers, Sector 11",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411017",
    bankName: "HDFC Bank",
    bankAccountNo: "50100123456789",
    bankIfsc: "HDFC0001234",
    bankBranch: "Baner, Pune",
    upiId: "technova@hdfcbank",
    invoicePrefix: "INV",
    invoiceNextNumber: 21,
    quotationPrefix: "QUO",
    quotationNextNumber: 6,
    termsConditions:
      "1. Payment due within 30 days of invoice date.\n2. Goods once delivered cannot be returned without prior approval.\n3. Subject to Pune jurisdiction.",
  });
  console.log("👤  Created user: demo@invoicepro.in / Demo@1234");

  // ── Clients ───────────────────────────────────────────────────────────────
  const clientData = [
    {
      companyName: "Infosys Limited",
      contactPerson: "Anil Sharma",
      email: "anil.sharma@infosys.com",
      phone: "9876501001",
      gstin: "29AABCI1681H1ZL",
      state: "Karnataka",
      city: "Bengaluru",
      openingBalance: 0,
    },
    {
      companyName: "Wipro Technologies",
      contactPerson: "Priya Menon",
      email: "priya.menon@wipro.com",
      phone: "9876501002",
      gstin: "29AAACW0035C1ZM",
      state: "Karnataka",
      city: "Bengaluru",
      openingBalance: 15000,
    },
    {
      companyName: "Tata Consultancy Services",
      contactPerson: "Suresh Nair",
      email: "suresh.nair@tcs.com",
      phone: "9876501003",
      gstin: "27AAACT2727Q1ZN",
      state: "Maharashtra",
      city: "Mumbai",
      openingBalance: 0,
    },
    {
      companyName: "HCL Technologies",
      contactPerson: "Meena Pillai",
      email: "meena.pillai@hcltech.com",
      phone: "9876501004",
      gstin: "09AAACH8345N1ZP",
      state: "Uttar Pradesh",
      city: "Noida",
      openingBalance: 0,
    },
    {
      companyName: "Reliance Industries",
      contactPerson: "Vikram Joshi",
      email: "vikram.joshi@ril.com",
      phone: "9876501005",
      gstin: "27AAACR5055K1ZD",
      state: "Maharashtra",
      city: "Mumbai",
      openingBalance: 50000,
    },
    {
      companyName: "Mahindra & Mahindra",
      contactPerson: "Deepa Kulkarni",
      email: "deepa.k@mahindra.com",
      phone: "9876501006",
      gstin: "27AABCM5992M1ZG",
      state: "Maharashtra",
      city: "Pune",
      openingBalance: 0,
    },
    {
      companyName: "Bajaj Finserv Ltd",
      contactPerson: "Rohit Patil",
      email: "rohit.patil@bajajfinserv.in",
      phone: "9876501007",
      gstin: "27AABCB8032M1ZR",
      state: "Maharashtra",
      city: "Pune",
      openingBalance: 0,
    },
    {
      companyName: "Zomato Private Limited",
      contactPerson: "Sneha Gupta",
      email: "sneha.gupta@zomato.com",
      phone: "9876501008",
      gstin: "06AABCZ2793G1ZK",
      state: "Haryana",
      city: "Gurugram",
      openingBalance: 8000,
    },
  ];
  const clients = await Client.insertMany(
    clientData.map((c) => ({
      ...c,
      user: user._id,
      address: `${c.city}, ${c.state}`,
      country: "India",
    })),
  );
  console.log(`👥  Created ${clients.length} clients`);

  // ── Vendors ───────────────────────────────────────────────────────────────
  const vendorData = [
    {
      companyName: "Amazon Web Services India",
      contactPerson: "AWS Support",
      email: "billing@aws.amazon.in",
      phone: "1800 3000 9009",
      gstin: "27AANCA4774K1ZN",
      state: "Maharashtra",
      city: "Mumbai",
    },
    {
      companyName: "Microsoft India Pvt Ltd",
      contactPerson: "Licensing Team",
      email: "licenses@microsoft.com",
      phone: "9999100100",
      gstin: "07AABCM9970J1ZQ",
      state: "Delhi",
      city: "New Delhi",
    },
    {
      companyName: "Stationery Mart Pune",
      contactPerson: "Ravi Deshmukh",
      email: "ravi@stationerymart.in",
      phone: "9823451234",
      gstin: "27AABFS1234K1ZT",
      state: "Maharashtra",
      city: "Pune",
    },
    {
      companyName: "Speedy Couriers Pvt Ltd",
      contactPerson: "Logistics Team",
      email: "ops@speedycouriers.in",
      phone: "9988776655",
      gstin: "27AAFCS5678M1ZY",
      state: "Maharashtra",
      city: "Pune",
    },
    {
      companyName: "HP India Sales Pvt Ltd",
      contactPerson: "Sales Desk",
      email: "sales@hp.com",
      phone: "1800 425 5678",
      gstin: "29AAACH8989K1ZH",
      state: "Karnataka",
      city: "Bengaluru",
    },
  ];
  const vendors = await Vendor.insertMany(
    vendorData.map((v) => ({
      ...v,
      user: user._id,
      address: `${v.city}, ${v.state}`,
      country: "India",
    })),
  );
  console.log(`🏭  Created ${vendors.length} vendors`);

  // ── Items ─────────────────────────────────────────────────────────────────
  const itemData = [
    // Services
    {
      name: "Web Development",
      type: "service",
      sacCode: "998314",
      unit: "Hrs",
      saleRate: 2500,
      purchaseRate: 0,
      taxRate: 18,
      currentStock: 0,
      minStock: 0,
      openingStock: 0,
      description: "Custom website development per hour",
    },
    {
      name: "Mobile App Development",
      type: "service",
      sacCode: "998314",
      unit: "Hrs",
      saleRate: 3500,
      purchaseRate: 0,
      taxRate: 18,
      currentStock: 0,
      minStock: 0,
      openingStock: 0,
      description: "iOS/Android app development per hour",
    },
    {
      name: "Cloud Hosting (Monthly)",
      type: "service",
      sacCode: "998316",
      unit: "Nos",
      saleRate: 12000,
      purchaseRate: 8000,
      taxRate: 18,
      currentStock: 0,
      minStock: 0,
      openingStock: 0,
      description: "Managed cloud hosting per month",
    },
    {
      name: "IT Consulting",
      type: "service",
      sacCode: "998313",
      unit: "Hrs",
      saleRate: 5000,
      purchaseRate: 0,
      taxRate: 18,
      currentStock: 0,
      minStock: 0,
      openingStock: 0,
      description: "IT strategy and consulting per hour",
    },
    {
      name: "Annual Maintenance Contract",
      type: "service",
      sacCode: "998317",
      unit: "Nos",
      saleRate: 48000,
      purchaseRate: 0,
      taxRate: 18,
      currentStock: 0,
      minStock: 0,
      openingStock: 0,
      description: "Annual software maintenance contract",
    },
    {
      name: "SEO & Digital Marketing",
      type: "service",
      sacCode: "998361",
      unit: "Nos",
      saleRate: 15000,
      purchaseRate: 0,
      taxRate: 18,
      currentStock: 0,
      minStock: 0,
      openingStock: 0,
      description: "Monthly SEO and digital marketing package",
    },
    {
      name: "Data Analytics Report",
      type: "service",
      sacCode: "998313",
      unit: "Nos",
      saleRate: 25000,
      purchaseRate: 0,
      taxRate: 18,
      currentStock: 0,
      minStock: 0,
      openingStock: 0,
      description: "Custom business data analytics report",
    },
    // Products
    {
      name: "Laptop (Dell Inspiron)",
      type: "product",
      hsnCode: "84713010",
      unit: "Nos",
      saleRate: 65000,
      purchaseRate: 52000,
      taxRate: 18,
      currentStock: 12,
      minStock: 3,
      openingStock: 15,
      description: "Dell Inspiron 15 3000 Series",
    },
    {
      name: "Wireless Mouse",
      type: "product",
      hsnCode: "84716060",
      unit: "Nos",
      saleRate: 1200,
      purchaseRate: 750,
      taxRate: 18,
      currentStock: 45,
      minStock: 10,
      openingStock: 50,
      description: "Logitech M235 Wireless Mouse",
    },
    {
      name: "Mechanical Keyboard",
      type: "product",
      hsnCode: "84716060",
      unit: "Nos",
      saleRate: 3500,
      purchaseRate: 2200,
      taxRate: 18,
      currentStock: 28,
      minStock: 5,
      openingStock: 30,
      description: "Cherry MX Blue Mechanical Keyboard",
    },
    {
      name: "HD Webcam",
      type: "product",
      hsnCode: "85258010",
      unit: "Nos",
      saleRate: 4200,
      purchaseRate: 2800,
      taxRate: 18,
      currentStock: 20,
      minStock: 5,
      openingStock: 20,
      description: "Logitech C920 HD Pro Webcam",
    },
    {
      name: "USB Hub (7-Port)",
      type: "product",
      hsnCode: "85366990",
      unit: "Nos",
      saleRate: 1800,
      purchaseRate: 1100,
      taxRate: 18,
      currentStock: 35,
      minStock: 10,
      openingStock: 40,
      description: "Anker 7-port USB 3.0 Hub",
    },
    {
      name: "External SSD (1TB)",
      type: "product",
      hsnCode: "84717070",
      unit: "Nos",
      saleRate: 8500,
      purchaseRate: 6200,
      taxRate: 18,
      currentStock: 18,
      minStock: 5,
      openingStock: 20,
      description: "Samsung T7 1TB Portable SSD",
    },
    {
      name: "Network Switch (24-Port)",
      type: "product",
      hsnCode: "85176990",
      unit: "Nos",
      saleRate: 22000,
      purchaseRate: 16000,
      taxRate: 18,
      currentStock: 8,
      minStock: 2,
      openingStock: 10,
      description: "TP-Link 24-Port Gigabit Switch",
    },
    {
      name: "Printer Ink Cartridge",
      type: "product",
      hsnCode: "84439910",
      unit: "Nos",
      saleRate: 850,
      purchaseRate: 520,
      taxRate: 12,
      currentStock: 4,
      minStock: 10,
      openingStock: 20,
      description: "HP 678 Black+Color Combo Ink",
    },
  ];
  const items = await Item.insertMany(
    itemData.map((i) => ({ ...i, user: user._id })),
  );
  console.log(`📦  Created ${items.length} items`);

  // Short aliases
  const [
    webDev,
    appDev,
    hosting,
    consulting,
    amc,
    seo,
    analytics,
    laptop,
    mouse,
    keyboard,
    webcam,
    usbHub,
    ssd,
    netSwitch,
    ink,
  ] = items;
  const [infosys, wipro, tcs, hcl, reliance, mahindra, bajaj, zomato] = clients;

  // ── Invoices (Sales) ──────────────────────────────────────────────────────
  const TERMS =
    "Payment due within 30 days.\nPlease include invoice number in your payment reference.";

  const invoiceSeeds = [
    // Paid invoices — older
    {
      number: "INV-0001",
      date: daysAgo(165),
      dueDate: daysAgo(135),
      client: infosys._id,
      clientName: infosys.companyName,
      clientGstin: infosys.gstin,
      clientState: "Karnataka",
      placeOfSupply: "Karnataka",
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: webDev.name,
          sacCode: webDev.sacCode,
          quantity: 80,
          rate: webDev.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: hosting.name,
          sacCode: hosting.sacCode,
          quantity: 3,
          rate: hosting.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0002",
      date: daysAgo(152),
      dueDate: daysAgo(122),
      client: wipro._id,
      clientName: wipro.companyName,
      clientGstin: wipro.gstin,
      clientState: "Karnataka",
      placeOfSupply: "Karnataka",
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: appDev.name,
          sacCode: appDev.sacCode,
          quantity: 60,
          rate: appDev.saleRate,
          discount: 5,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0003",
      date: daysAgo(140),
      dueDate: daysAgo(110),
      client: tcs._id,
      clientName: tcs.companyName,
      clientGstin: tcs.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: consulting.name,
          sacCode: consulting.sacCode,
          quantity: 20,
          rate: consulting.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: laptop.name,
          hsnCode: laptop.hsnCode,
          quantity: 5,
          rate: laptop.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0004",
      date: daysAgo(128),
      dueDate: daysAgo(98),
      client: mahindra._id,
      clientName: mahindra.companyName,
      clientGstin: mahindra.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: amc.name,
          sacCode: amc.sacCode,
          quantity: 1,
          rate: amc.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0005",
      date: daysAgo(120),
      dueDate: daysAgo(90),
      client: hcl._id,
      clientName: hcl.companyName,
      clientGstin: hcl.gstin,
      clientState: "Uttar Pradesh",
      placeOfSupply: "Uttar Pradesh",
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: seo.name,
          sacCode: seo.sacCode,
          quantity: 3,
          rate: seo.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: analytics.name,
          sacCode: analytics.sacCode,
          quantity: 1,
          rate: analytics.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0006",
      date: daysAgo(108),
      dueDate: daysAgo(78),
      client: reliance._id,
      clientName: reliance.companyName,
      clientGstin: reliance.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: netSwitch.name,
          hsnCode: netSwitch.hsnCode,
          quantity: 3,
          rate: netSwitch.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: usbHub.name,
          hsnCode: usbHub.hsnCode,
          quantity: 10,
          rate: usbHub.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0007",
      date: daysAgo(95),
      dueDate: daysAgo(65),
      client: bajaj._id,
      clientName: bajaj.companyName,
      clientGstin: bajaj.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: webDev.name,
          sacCode: webDev.sacCode,
          quantity: 120,
          rate: webDev.saleRate,
          discount: 10,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0008",
      date: daysAgo(85),
      dueDate: daysAgo(55),
      client: zomato._id,
      clientName: zomato.companyName,
      clientGstin: zomato.gstin,
      clientState: "Haryana",
      placeOfSupply: "Haryana",
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      termsConditions: TERMS,
      lines: [
        {
          name: appDev.name,
          sacCode: appDev.sacCode,
          quantity: 100,
          rate: appDev.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: hosting.name,
          sacCode: hosting.sacCode,
          quantity: 2,
          rate: hosting.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    // Partial payment
    {
      number: "INV-0009",
      date: daysAgo(72),
      dueDate: daysAgo(42),
      client: infosys._id,
      clientName: infosys.companyName,
      clientGstin: infosys.gstin,
      clientState: "Karnataka",
      placeOfSupply: "Karnataka",
      isInterstate: true,
      status: "partial",
      termsConditions: TERMS,
      amountPaid: 50000,
      lines: [
        {
          name: consulting.name,
          sacCode: consulting.sacCode,
          quantity: 30,
          rate: consulting.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: analytics.name,
          sacCode: analytics.sacCode,
          quantity: 2,
          rate: analytics.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0010",
      date: daysAgo(60),
      dueDate: daysAgo(30),
      client: tcs._id,
      clientName: tcs.companyName,
      clientGstin: tcs.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "partial",
      termsConditions: TERMS,
      amountPaid: 75000,
      lines: [
        {
          name: laptop.name,
          hsnCode: laptop.hsnCode,
          quantity: 3,
          rate: laptop.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: keyboard.name,
          hsnCode: keyboard.hsnCode,
          quantity: 5,
          rate: keyboard.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: mouse.name,
          hsnCode: mouse.hsnCode,
          quantity: 10,
          rate: mouse.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    // Overdue
    {
      number: "INV-0011",
      date: daysAgo(55),
      dueDate: daysAgo(25),
      client: wipro._id,
      clientName: wipro.companyName,
      clientGstin: wipro.gstin,
      clientState: "Karnataka",
      placeOfSupply: "Karnataka",
      isInterstate: true,
      status: "overdue",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: webDev.name,
          sacCode: webDev.sacCode,
          quantity: 50,
          rate: webDev.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: seo.name,
          sacCode: seo.sacCode,
          quantity: 2,
          rate: seo.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0012",
      date: daysAgo(48),
      dueDate: daysAgo(18),
      client: hcl._id,
      clientName: hcl.companyName,
      clientGstin: hcl.gstin,
      clientState: "Uttar Pradesh",
      placeOfSupply: "Uttar Pradesh",
      isInterstate: true,
      status: "overdue",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: ssd.name,
          hsnCode: ssd.hsnCode,
          quantity: 8,
          rate: ssd.saleRate,
          discount: 5,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: webcam.name,
          hsnCode: webcam.hsnCode,
          quantity: 5,
          rate: webcam.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    // Recent — sent/viewed
    {
      number: "INV-0013",
      date: daysAgo(28),
      dueDate: daysAgo(0),
      client: reliance._id,
      clientName: reliance.companyName,
      clientGstin: reliance.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "sent",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: amc.name,
          sacCode: amc.sacCode,
          quantity: 2,
          rate: amc.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0014",
      date: daysAgo(20),
      dueDate: daysAgo(-10),
      client: mahindra._id,
      clientName: mahindra.companyName,
      clientGstin: mahindra.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "viewed",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: laptop.name,
          hsnCode: laptop.hsnCode,
          quantity: 8,
          rate: laptop.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: mouse.name,
          hsnCode: mouse.hsnCode,
          quantity: 8,
          rate: mouse.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
      shippingCharges: 500,
    },

    {
      number: "INV-0015",
      date: daysAgo(14),
      dueDate: daysAgo(-16),
      client: bajaj._id,
      clientName: bajaj.companyName,
      clientGstin: bajaj.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "sent",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: consulting.name,
          sacCode: consulting.sacCode,
          quantity: 15,
          rate: consulting.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0016",
      date: daysAgo(10),
      dueDate: daysAgo(-20),
      client: zomato._id,
      clientName: zomato.companyName,
      clientGstin: zomato.gstin,
      clientState: "Haryana",
      placeOfSupply: "Haryana",
      isInterstate: true,
      status: "sent",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: appDev.name,
          sacCode: appDev.sacCode,
          quantity: 40,
          rate: appDev.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: hosting.name,
          sacCode: hosting.sacCode,
          quantity: 1,
          rate: hosting.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0017",
      date: daysAgo(7),
      dueDate: daysAgo(-23),
      client: tcs._id,
      clientName: tcs.companyName,
      clientGstin: tcs.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "sent",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: webDev.name,
          sacCode: webDev.sacCode,
          quantity: 60,
          rate: webDev.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0018",
      date: daysAgo(5),
      dueDate: daysAgo(-25),
      client: infosys._id,
      clientName: infosys.companyName,
      clientGstin: infosys.gstin,
      clientState: "Karnataka",
      placeOfSupply: "Karnataka",
      isInterstate: true,
      status: "draft",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: analytics.name,
          sacCode: analytics.sacCode,
          quantity: 3,
          rate: analytics.saleRate,
          discount: 10,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0019",
      date: daysAgo(3),
      dueDate: daysAgo(-27),
      client: reliance._id,
      clientName: reliance.companyName,
      clientGstin: reliance.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "draft",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: netSwitch.name,
          hsnCode: netSwitch.hsnCode,
          quantity: 5,
          rate: netSwitch.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: usbHub.name,
          hsnCode: usbHub.hsnCode,
          quantity: 20,
          rate: usbHub.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },

    {
      number: "INV-0020",
      date: daysAgo(1),
      dueDate: daysAgo(-29),
      client: wipro._id,
      clientName: wipro.companyName,
      clientGstin: wipro.gstin,
      clientState: "Karnataka",
      placeOfSupply: "Karnataka",
      isInterstate: true,
      status: "draft",
      amountPaid: 0,
      termsConditions: TERMS,
      lines: [
        {
          name: amc.name,
          sacCode: amc.sacCode,
          quantity: 1,
          rate: amc.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
  ];

  const invoiceDocs = invoiceSeeds.map(({ lines, ...rest }) =>
    buildInvoice({ ...rest, type: "invoice", user: user._id }, lines),
  );
  await Invoice.insertMany(invoiceDocs);
  console.log(`🧾  Created ${invoiceDocs.length} invoices`);

  // ── Quotations ────────────────────────────────────────────────────────────
  const quotationSeeds = [
    {
      number: "QUO-0001",
      date: daysAgo(80),
      validTill: daysAgo(50),
      client: hcl._id,
      clientName: hcl.companyName,
      clientGstin: hcl.gstin,
      clientState: "Uttar Pradesh",
      placeOfSupply: "Uttar Pradesh",
      isInterstate: true,
      status: "converted",
      lines: [
        {
          name: webDev.name,
          sacCode: webDev.sacCode,
          quantity: 100,
          rate: webDev.saleRate,
          discount: 10,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "QUO-0002",
      date: daysAgo(45),
      validTill: daysAgo(15),
      client: bajaj._id,
      clientName: bajaj.companyName,
      clientGstin: bajaj.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "sent",
      lines: [
        {
          name: amc.name,
          sacCode: amc.sacCode,
          quantity: 1,
          rate: amc.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "QUO-0003",
      date: daysAgo(30),
      validTill: daysAgo(0),
      client: zomato._id,
      clientName: zomato.companyName,
      clientGstin: zomato.gstin,
      clientState: "Haryana",
      placeOfSupply: "Haryana",
      isInterstate: true,
      status: "viewed",
      lines: [
        {
          name: appDev.name,
          sacCode: appDev.sacCode,
          quantity: 150,
          rate: appDev.saleRate,
          discount: 5,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "QUO-0004",
      date: daysAgo(12),
      validTill: daysAgo(-18),
      client: mahindra._id,
      clientName: mahindra.companyName,
      clientGstin: mahindra.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "draft",
      lines: [
        {
          name: laptop.name,
          hsnCode: laptop.hsnCode,
          quantity: 20,
          rate: laptop.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: keyboard.name,
          hsnCode: keyboard.hsnCode,
          quantity: 20,
          rate: keyboard.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "QUO-0005",
      date: daysAgo(5),
      validTill: daysAgo(-25),
      client: reliance._id,
      clientName: reliance.companyName,
      clientGstin: reliance.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "draft",
      lines: [
        {
          name: consulting.name,
          sacCode: consulting.sacCode,
          quantity: 40,
          rate: consulting.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
  ];
  const quotationDocs = quotationSeeds.map(({ lines, ...rest }) =>
    buildInvoice({ ...rest, type: "quotation", user: user._id }, lines),
  );
  await Invoice.insertMany(quotationDocs);
  console.log(`📋  Created ${quotationDocs.length} quotations`);

  // ── Purchase Bills ────────────────────────────────────────────────────────
  const [aws, microsoft, stationery, courier, hp] = vendors;
  const pbSeeds = [
    {
      number: "PB-0001",
      date: daysAgo(120),
      dueDate: daysAgo(90),
      vendor: aws._id,
      clientName: aws.companyName,
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      lines: [
        {
          name: "AWS EC2 Reserved Instance",
          quantity: 1,
          rate: 35000,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "PB-0002",
      date: daysAgo(90),
      dueDate: daysAgo(60),
      vendor: microsoft._id,
      clientName: microsoft.companyName,
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      lines: [
        {
          name: "Microsoft 365 Business Standard (10 users)",
          quantity: 10,
          rate: 1250,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "PB-0003",
      date: daysAgo(55),
      dueDate: daysAgo(25),
      vendor: hp._id,
      clientName: hp.companyName,
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      lines: [
        {
          name: laptop.name,
          hsnCode: laptop.hsnCode,
          quantity: 5,
          rate: laptop.purchaseRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
        {
          name: mouse.name,
          hsnCode: mouse.hsnCode,
          quantity: 20,
          rate: mouse.purchaseRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "PB-0004",
      date: daysAgo(15),
      dueDate: daysAgo(-15),
      vendor: stationery._id,
      clientName: stationery.companyName,
      isInterstate: false,
      status: "sent",
      amountPaid: 0,
      lines: [
        {
          name: "A4 Paper (500 Sheets)",
          quantity: 10,
          rate: 450,
          discount: 0,
          discountType: "percent",
          taxRate: 12,
        },
        {
          name: "Pens & Stationery Kit",
          quantity: 5,
          rate: 350,
          discount: 0,
          discountType: "percent",
          taxRate: 12,
        },
        {
          name: ink.name,
          hsnCode: ink.hsnCode,
          quantity: 6,
          rate: ink.purchaseRate,
          discount: 0,
          discountType: "percent",
          taxRate: 12,
        },
      ],
    },
  ];
  const pbDocs = pbSeeds.map(({ lines, ...rest }) =>
    buildInvoice(
      {
        ...rest,
        type: "purchase_bill",
        user: user._id,
        placeOfSupply: "Maharashtra",
      },
      lines,
    ),
  );
  await Invoice.insertMany(pbDocs);
  console.log(`🛒  Created ${pbDocs.length} purchase bills`);

  // ── Credit Notes ──────────────────────────────────────────────────────────
  const cnSeeds = [
    {
      number: "CN-0001",
      date: daysAgo(60),
      client: wipro._id,
      clientName: wipro.companyName,
      clientGstin: wipro.gstin,
      clientState: "Karnataka",
      placeOfSupply: "Karnataka",
      isInterstate: true,
      status: "paid",
      amountPaid: undefined,
      notes: "Credit note against INV-0002 — 10% discount adjustment",
      lines: [
        {
          name: appDev.name,
          sacCode: appDev.sacCode,
          quantity: 6,
          rate: appDev.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
    {
      number: "CN-0002",
      date: daysAgo(20),
      client: tcs._id,
      clientName: tcs.companyName,
      clientGstin: tcs.gstin,
      clientState: "Maharashtra",
      placeOfSupply: "Maharashtra",
      isInterstate: false,
      status: "paid",
      amountPaid: undefined,
      notes: "Credit note for returned keyboard units",
      lines: [
        {
          name: keyboard.name,
          hsnCode: keyboard.hsnCode,
          quantity: 2,
          rate: keyboard.saleRate,
          discount: 0,
          discountType: "percent",
          taxRate: 18,
        },
      ],
    },
  ];
  const cnDocs = cnSeeds.map(({ lines, ...rest }) =>
    buildInvoice({ ...rest, type: "credit_note", user: user._id }, lines),
  );
  await Invoice.insertMany(cnDocs);
  console.log(`🔄  Created ${cnDocs.length} credit notes`);

  // ── Expenses ──────────────────────────────────────────────────────────────
  const expenseSeeds = [
    // Office Rent
    {
      date: daysAgo(150),
      category: "Office Rent",
      description: "Office rent — January",
      amount: 45000,
      taxAmount: 0,
      totalAmount: 45000,
      paymentMethod: "bank_transfer",
      vendorName: "Sai Chambers Owners Association",
    },
    {
      date: daysAgo(120),
      category: "Office Rent",
      description: "Office rent — February",
      amount: 45000,
      taxAmount: 0,
      totalAmount: 45000,
      paymentMethod: "bank_transfer",
      vendorName: "Sai Chambers Owners Association",
    },
    {
      date: daysAgo(90),
      category: "Office Rent",
      description: "Office rent — March",
      amount: 45000,
      taxAmount: 0,
      totalAmount: 45000,
      paymentMethod: "bank_transfer",
      vendorName: "Sai Chambers Owners Association",
    },
    {
      date: daysAgo(60),
      category: "Office Rent",
      description: "Office rent — April",
      amount: 45000,
      taxAmount: 0,
      totalAmount: 45000,
      paymentMethod: "bank_transfer",
      vendorName: "Sai Chambers Owners Association",
    },
    {
      date: daysAgo(30),
      category: "Office Rent",
      description: "Office rent — May",
      amount: 45000,
      taxAmount: 0,
      totalAmount: 45000,
      paymentMethod: "bank_transfer",
      vendorName: "Sai Chambers Owners Association",
    },
    // Salaries
    {
      date: daysAgo(145),
      category: "Salaries",
      description: "Staff salaries — January",
      amount: 185000,
      taxAmount: 0,
      totalAmount: 185000,
      paymentMethod: "bank_transfer",
      vendorName: "Payroll",
    },
    {
      date: daysAgo(115),
      category: "Salaries",
      description: "Staff salaries — February",
      amount: 185000,
      taxAmount: 0,
      totalAmount: 185000,
      paymentMethod: "bank_transfer",
      vendorName: "Payroll",
    },
    {
      date: daysAgo(85),
      category: "Salaries",
      description: "Staff salaries — March",
      amount: 190000,
      taxAmount: 0,
      totalAmount: 190000,
      paymentMethod: "bank_transfer",
      vendorName: "Payroll",
    },
    {
      date: daysAgo(55),
      category: "Salaries",
      description: "Staff salaries — April",
      amount: 190000,
      taxAmount: 0,
      totalAmount: 190000,
      paymentMethod: "bank_transfer",
      vendorName: "Payroll",
    },
    {
      date: daysAgo(25),
      category: "Salaries",
      description: "Staff salaries — May",
      amount: 195000,
      taxAmount: 0,
      totalAmount: 195000,
      paymentMethod: "bank_transfer",
      vendorName: "Payroll",
    },
    // Software & Subscriptions
    {
      date: daysAgo(140),
      category: "Software & Subscriptions",
      description: "AWS EC2 monthly — Jan",
      amount: 29661,
      taxAmount: 5339,
      totalAmount: 35000,
      paymentMethod: "credit_card",
      vendor: aws._id,
      vendorName: aws.companyName,
    },
    {
      date: daysAgo(110),
      category: "Software & Subscriptions",
      description: "AWS EC2 monthly — Feb",
      amount: 29661,
      taxAmount: 5339,
      totalAmount: 35000,
      paymentMethod: "credit_card",
      vendor: aws._id,
      vendorName: aws.companyName,
    },
    {
      date: daysAgo(80),
      category: "Software & Subscriptions",
      description: "Microsoft 365 licenses",
      amount: 10593,
      taxAmount: 2257,
      totalAmount: 12850,
      paymentMethod: "credit_card",
      vendor: microsoft._id,
      vendorName: microsoft.companyName,
    },
    {
      date: daysAgo(50),
      category: "Software & Subscriptions",
      description: "GitHub Team plan (annual)",
      amount: 8474,
      taxAmount: 1526,
      totalAmount: 10000,
      paymentMethod: "credit_card",
      vendorName: "GitHub Inc.",
    },
    // Travel & Conveyance
    {
      date: daysAgo(130),
      category: "Travel & Conveyance",
      description: "Flight tickets — Pune to Bengaluru (client visit)",
      amount: 12000,
      taxAmount: 600,
      totalAmount: 12600,
      paymentMethod: "credit_card",
      vendorName: "IndiGo Airlines",
    },
    {
      date: daysAgo(95),
      category: "Travel & Conveyance",
      description: "Hotel stay — 2 nights Bengaluru",
      amount: 8500,
      taxAmount: 1530,
      totalAmount: 10030,
      paymentMethod: "credit_card",
      vendorName: "Ibis Bengaluru",
    },
    {
      date: daysAgo(40),
      category: "Travel & Conveyance",
      description: "Cab & local conveyance — April",
      amount: 3200,
      taxAmount: 0,
      totalAmount: 3200,
      paymentMethod: "cash",
      vendorName: "Various",
    },
    // Office Supplies
    {
      date: daysAgo(100),
      category: "Office Supplies",
      description: "Stationery & printing supplies",
      amount: 4821,
      taxAmount: 578,
      totalAmount: 5399,
      paymentMethod: "cash",
      vendor: stationery._id,
      vendorName: stationery.companyName,
    },
    {
      date: daysAgo(35),
      category: "Office Supplies",
      description: "Printer cartridges & paper",
      amount: 3125,
      taxAmount: 375,
      totalAmount: 3500,
      paymentMethod: "cash",
      vendor: stationery._id,
      vendorName: stationery.companyName,
    },
    // Utilities
    {
      date: daysAgo(135),
      category: "Utilities",
      description: "Electricity bill — January",
      amount: 8200,
      taxAmount: 0,
      totalAmount: 8200,
      paymentMethod: "bank_transfer",
      vendorName: "MSEDCL",
    },
    {
      date: daysAgo(105),
      category: "Utilities",
      description: "Electricity bill — February",
      amount: 7800,
      taxAmount: 0,
      totalAmount: 7800,
      paymentMethod: "bank_transfer",
      vendorName: "MSEDCL",
    },
    {
      date: daysAgo(75),
      category: "Utilities",
      description: "Internet & telephone — March",
      amount: 5500,
      taxAmount: 990,
      totalAmount: 6490,
      paymentMethod: "bank_transfer",
      vendorName: "Tata Tele Business Services",
    },
    // Marketing
    {
      date: daysAgo(88),
      category: "Marketing",
      description: "Google Ads campaign — March",
      amount: 25000,
      taxAmount: 4500,
      totalAmount: 29500,
      paymentMethod: "credit_card",
      vendorName: "Google India",
    },
    {
      date: daysAgo(45),
      category: "Marketing",
      description: "LinkedIn premium & sponsored posts",
      amount: 15000,
      taxAmount: 2700,
      totalAmount: 17700,
      paymentMethod: "credit_card",
      vendorName: "LinkedIn India",
    },
    // Miscellaneous
    {
      date: daysAgo(70),
      category: "Miscellaneous",
      description: "Team lunch & refreshments",
      amount: 4500,
      taxAmount: 0,
      totalAmount: 4500,
      paymentMethod: "cash",
      vendorName: "Various restaurants",
    },
    {
      date: daysAgo(22),
      category: "Miscellaneous",
      description: "Courier & delivery charges",
      amount: 1800,
      taxAmount: 324,
      totalAmount: 2124,
      paymentMethod: "cash",
      vendor: courier._id,
      vendorName: courier.companyName,
    },
  ];

  await Expense.insertMany(expenseSeeds.map((e) => ({ ...e, user: user._id })));
  console.log(`💸  Created ${expenseSeeds.length} expenses`);

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🎉  Seed completed successfully!\n");
  console.log("   Login credentials:");
  console.log("   Email    : demo@invoicepro.in");
  console.log("   Password : Demo@1234");
  console.log("\n   What was created:");
  console.log(`   • 1 user  (TechNova Solutions Pvt. Ltd.)`);
  console.log(`   • ${clients.length} clients (Infosys, Wipro, TCS, HCL...)`);
  console.log(`   • ${vendors.length} vendors (AWS, Microsoft, HP...)`);
  console.log(`   • ${items.length} items  (7 services + 8 products)`);
  console.log(`   • 20 invoices (paid, partial, overdue, draft)`);
  console.log(`   • 5  quotations`);
  console.log(`   • 4  purchase bills`);
  console.log(`   • 2  credit notes`);
  console.log(
    `   • ${expenseSeeds.length} expenses (rent, salaries, cloud, travel...)`,
  );
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
