const Invoice = require("../models/Invoice");
const Item = require("../models/Item");
const User = require("../models/User");
const mongoose = require("mongoose");

const calculateTotals = (
  lineItems,
  shippingCharges = 0,
  otherCharges = 0,
  isInterstate = false,
) => {
  let subtotal = 0,
    totalDiscount = 0,
    totalCgst = 0,
    totalSgst = 0,
    totalIgst = 0,
    totalCess = 0;

  const calculatedItems = lineItems.map((item) => {
    const baseAmount = item.quantity * item.rate;
    const discountAmount =
      item.discountType === "percent"
        ? (baseAmount * (item.discount || 0)) / 100
        : item.discount || 0;
    const amount = baseAmount - discountAmount;
    const taxAmount =
      item.taxType !== "None" ? (amount * (item.taxRate || 0)) / 100 : 0;
    const cessAmount = item.cessRate ? (amount * item.cessRate) / 100 : 0;

    let cgst = 0,
      sgst = 0,
      igst = 0;
    if (item.taxType === "GST" || item.taxType === "VAT") {
      if (isInterstate) {
        igst = taxAmount;
      } else {
        cgst = taxAmount / 2;
        sgst = taxAmount / 2;
      }
    } else if (item.taxType === "IGST") {
      igst = taxAmount;
    }

    subtotal += baseAmount;
    totalDiscount += discountAmount;
    totalCgst += cgst;
    totalSgst += sgst;
    totalIgst += igst;
    totalCess += cessAmount;

    return {
      item:
        item.item && mongoose.isValidObjectId(item.item)
          ? item.item
          : undefined,
      name: item.name,
      description: item.description,
      hsnCode: item.hsnCode || item.hsn,
      sacCode: item.sacCode || item.sac,
      quantity: item.quantity,
      unit: item.unit,
      rate: item.rate,
      discount: item.discount || 0,
      discountType: item.discountType || "percent",
      taxRate: item.taxRate || 0,
      taxType: item.taxType || "GST",
      cessRate: item.cessRate || 0,
      amount,
      cgst,
      sgst,
      igst,
      cess: cessAmount,
      totalAmount: amount + taxAmount + cessAmount,
    };
  });

  const totalTax = totalCgst + totalSgst + totalIgst + totalCess;
  const grandTotal =
    subtotal -
    totalDiscount +
    totalTax +
    (Number(shippingCharges) || 0) +
    (Number(otherCharges) || 0);
  const roundOff = Math.round(grandTotal) - grandTotal;
  const totalAmount = grandTotal + roundOff;

  return {
    calculatedItems,
    subtotal,
    totalDiscount,
    totalCgst,
    totalSgst,
    totalIgst,
    totalCess,
    totalTax,
    roundOff,
    totalAmount,
  };
};

const sanitizeBody = (body) => {
  const out = { ...body };
  ["client", "vendor", "linkedDocument"].forEach((field) => {
    if (
      !out[field] ||
      out[field] === "" ||
      !mongoose.isValidObjectId(String(out[field]))
    ) {
      delete out[field];
    }
  });
  return out;
};

const createDocRoute = (type) => {
  const router = require("express").Router();
  const auth = require("../middleware/auth");

  router.get("/", auth, async (req, res) => {
    try {
      const {
        status,
        client,
        vendor,
        from,
        to,
        page = 1,
        limit = 20,
      } = req.query;
      let query = { user: req.user.id, type };
      if (status) query.status = status;
      if (client && mongoose.isValidObjectId(client)) query.client = client;
      if (vendor && mongoose.isValidObjectId(vendor)) query.vendor = vendor;
      if (from || to) {
        query.date = {};
        if (from) query.date.$gte = new Date(from);
        if (to) query.date.$lte = new Date(to);
      }
      const skip = (page - 1) * limit;
      const [docs, total] = await Promise.all([
        Invoice.find(query)
          .sort({ date: -1 })
          .skip(skip)
          .limit(Number(limit))
          .populate("client", "companyName")
          .populate("vendor", "companyName"),
        Invoice.countDocuments(query),
      ]);
      res.json({ docs, total, pages: Math.ceil(total / limit) });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  router.post("/", auth, async (req, res) => {
    try {
      const user = await User.findById(req.user.id);
      const {
        lineItems = [],
        shippingCharges,
        otherCharges,
        isInterstate,
        number: customNumber,
        ...rawRest
      } = req.body;

      const rest = sanitizeBody(rawRest);

      const validLineItems = lineItems.filter(
        (li) => li.name && li.name.trim() !== "",
      );
      if (validLineItems.length === 0) {
        return res
          .status(400)
          .json({ message: "At least one line item with a name is required." });
      }

      let number = customNumber;
      if (!number) {
        const prefixMap = {
          invoice: "invoicePrefix",
          quotation: "quotationPrefix",
          proforma: "proformaPrefix",
          purchase_order: "purchaseOrderPrefix",
          purchase_bill: "purchaseBillPrefix",
          delivery_challan: "deliveryChallanPrefix",
          credit_note: "creditNotePrefix",
          debit_note: "debitNotePrefix",
        };
        const nextNumMap = {
          invoice: "invoiceNextNumber",
          quotation: "quotationNextNumber",
          proforma: "proformaNextNumber",
          purchase_order: "purchaseOrderNextNumber",
          purchase_bill: "purchaseBillNextNumber",
          delivery_challan: "deliveryChallanNextNumber",
          credit_note: "creditNoteNextNumber",
          debit_note: "debitNoteNextNumber",
        };
        const prefix = user[prefixMap[type]] || type.toUpperCase().slice(0, 3);
        const nextNum = user[nextNumMap[type]] || 1;
        number = `${prefix}-${String(nextNum).padStart(4, "0")}`;
        if (nextNumMap[type]) {
          await User.findByIdAndUpdate(req.user.id, {
            $inc: { [nextNumMap[type]]: 1 },
          });
        }
      }

      const { calculatedItems, ...totals } = calculateTotals(
        validLineItems,
        shippingCharges,
        otherCharges,
        isInterstate,
      );

      const doc = await Invoice.create({
        ...rest,
        type,
        number,
        user: req.user.id,
        lineItems: calculatedItems,
        shippingCharges: Number(shippingCharges) || 0,
        otherCharges: Number(otherCharges) || 0,
        isInterstate: Boolean(isInterstate),
        ...totals,
        balanceDue: totals.totalAmount - (Number(rest.amountPaid) || 0),
      });

      if (type === "invoice") {
        for (const item of validLineItems) {
          if (item.item && mongoose.isValidObjectId(item.item))
            await Item.findByIdAndUpdate(item.item, {
              $inc: { currentStock: -item.quantity },
            });
        }
      } else if (type === "purchase_bill") {
        for (const item of validLineItems) {
          if (item.item && mongoose.isValidObjectId(item.item))
            await Item.findByIdAndUpdate(item.item, {
              $inc: { currentStock: item.quantity },
            });
        }
      }

      await doc.populate("client", "companyName");
      await doc.populate("vendor", "companyName");
      res.status(201).json(doc);
    } catch (err) {
      console.error("Create doc error:", err.message);
      res.status(500).json({ message: err.message });
    }
  });

  router.get("/:id", auth, async (req, res) => {
    try {
      const doc = await Invoice.findOne({
        _id: req.params.id,
        user: req.user.id,
        type,
      })
        .populate("client")
        .populate("vendor")
        .populate("user", "-password");
      if (!doc) return res.status(404).json({ message: "Not found" });
      res.json(doc);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  router.put("/:id", auth, async (req, res) => {
    try {
      const {
        lineItems = [],
        shippingCharges,
        otherCharges,
        isInterstate,
        ...rawRest
      } = req.body;
      const rest = sanitizeBody(rawRest);
      const validLineItems = lineItems.filter(
        (li) => li.name && li.name.trim() !== "",
      );
      const { calculatedItems, ...totals } = calculateTotals(
        validLineItems,
        shippingCharges,
        otherCharges,
        isInterstate,
      );
      const doc = await Invoice.findOneAndUpdate(
        { _id: req.params.id, user: req.user.id, type },
        {
          ...rest,
          lineItems: calculatedItems,
          shippingCharges,
          otherCharges,
          isInterstate,
          ...totals,
          balanceDue: totals.totalAmount - (Number(rest.amountPaid) || 0),
        },
        { new: true, runValidators: false },
      )
        .populate("client", "companyName")
        .populate("vendor", "companyName");
      if (!doc) return res.status(404).json({ message: "Not found" });
      res.json(doc);
    } catch (err) {
      console.error("Update doc error:", err.message);
      res.status(500).json({ message: err.message });
    }
  });

  router.delete("/:id", auth, async (req, res) => {
    try {
      await Invoice.findOneAndDelete({
        _id: req.params.id,
        user: req.user.id,
        type,
      });
      res.json({ message: "Deleted" });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  router.post("/:id/payment", auth, async (req, res) => {
    try {
      const doc = await Invoice.findOne({
        _id: req.params.id,
        user: req.user.id,
      });
      if (!doc) return res.status(404).json({ message: "Not found" });
      doc.payments.push(req.body);
      doc.amountPaid = (doc.amountPaid || 0) + Number(req.body.amount);
      doc.balanceDue = doc.totalAmount - doc.amountPaid;
      doc.status =
        doc.balanceDue <= 0
          ? "paid"
          : doc.amountPaid > 0
            ? "partial"
            : doc.status;
      await doc.save();
      res.json(doc);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  router.post("/:id/convert", auth, async (req, res) => {
    try {
      const source = await Invoice.findOne({
        _id: req.params.id,
        user: req.user.id,
      });
      if (!source) return res.status(404).json({ message: "Not found" });
      const user = await User.findById(req.user.id);
      const number = `${user.invoicePrefix || "INV"}-${String(user.invoiceNextNumber || 1).padStart(4, "0")}`;
      await User.findByIdAndUpdate(req.user.id, {
        $inc: { invoiceNextNumber: 1 },
      });
      const sourceObj = source.toObject();
      delete sourceObj._id;
      delete sourceObj.createdAt;
      delete sourceObj.updatedAt;
      const invoice = await Invoice.create({
        ...sourceObj,
        type: "invoice",
        number,
        linkedDocument: source._id,
        linkedDocumentType: source.type,
        status: "draft",
      });
      await Invoice.findByIdAndUpdate(source._id, { status: "converted" });
      res.json(invoice);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  return router;
};

module.exports = { createDocRoute };
