const router = require('express').Router();
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const Item = require('../models/Item');
const auth = require('../middleware/auth');
const mongoose = require('mongoose');

const dateMatch = (from, to) => {
  if (!from && !to) return {};
  const d = {};
  if (from) d.$gte = new Date(from);
  if (to) { const t = new Date(to); t.setHours(23,59,59,999); d.$lte = t; }
  return { date: d };
};

// Sales summary
router.get('/sales-summary', auth, async (req, res) => {
  try {
    const { from, to } = req.query;
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const match = { user: userId, type: 'invoice', status: { $ne: 'cancelled' }, ...dateMatch(from, to) };

    const [totals] = await Invoice.aggregate([
      { $match: match },
      { $group: { _id: null, totalSales: { $sum: '$totalAmount' }, totalCollected: { $sum: '$amountPaid' }, count: { $sum: 1 } } }
    ]);

    const byMonth = await Invoice.aggregate([
      { $match: match },
      { $group: { _id: { $dateToString: { format: '%b %Y', date: '$date' } }, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    const topClients = await Invoice.aggregate([
      { $match: match },
      { $lookup: { from: 'clients', localField: 'client', foreignField: '_id', as: 'clientData' } },
      { $unwind: { path: '$clientData', preserveNullAndEmptyArrays: true } },
      { $group: { _id: '$client', clientName: { $first: '$clientData.companyName' }, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } }, { $limit: 10 }
    ]);

    res.json({
      totalSales: totals?.totalSales || 0,
      totalInvoices: totals?.count || 0,
      totalCollected: totals?.totalCollected || 0,
      outstanding: (totals?.totalSales || 0) - (totals?.totalCollected || 0),
      byMonth,
      topClients,
    });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GST report
router.get('/gst', auth, async (req, res) => {
  try {
    const { from, to } = req.query;
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const match = { user: userId, type: 'invoice', status: { $ne: 'cancelled' }, ...dateMatch(from, to) };

    const invoices = await Invoice.find(match).populate('client', 'companyName gstin').sort({ date: -1 });

    let totalTaxable = 0, totalCGST = 0, totalSGST = 0, totalIGST = 0;
    const rows = invoices.map(inv => {
      const taxable = inv.subtotal - (inv.totalDiscount || 0);
      totalTaxable += taxable;
      totalCGST += inv.totalCgst || 0;
      totalSGST += inv.totalSgst || 0;
      totalIGST += inv.totalIgst || 0;
      return {
        number: inv.number,
        date: inv.date,
        clientName: inv.client?.companyName || 'N/A',
        taxableAmount: taxable,
        cgst: inv.totalCgst || 0,
        sgst: inv.totalSgst || 0,
        igst: inv.totalIgst || 0,
        total: inv.totalAmount,
      };
    });

    res.json({ totalTaxable, totalCGST, totalSGST, totalIGST, totalTax: totalCGST + totalSGST + totalIGST, rows });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Stock report
router.get('/stock', auth, async (req, res) => {
  try {
    const items = await Item.find({ user: req.user.id }).sort({ name: 1 });
    const lowStockCount = items.filter(i => i.stock <= (i.minStock || 0)).length;
    res.json({ items, totalItems: items.length, lowStockCount });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Expense summary
router.get('/expense-summary', auth, async (req, res) => {
  try {
    const { from, to } = req.query;
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const match = { user: userId, ...dateMatch(from, to) };

    const rows = await Expense.find(match).sort({ date: -1 });

    const byCategory = {};
    let total = 0;
    rows.forEach(e => {
      byCategory[e.category] = (byCategory[e.category] || 0) + e.totalAmount;
      total += e.totalAmount;
    });

    res.json({ total, byCategory, rows });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Profit & Loss
router.get('/profit-loss', auth, async (req, res) => {
  try {
    const { from, to } = req.query;
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const dm = dateMatch(from, to);

    const [salesRes] = await Invoice.aggregate([
      { $match: { user: userId, type: 'invoice', status: { $ne: 'cancelled' }, ...dm } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const [purchaseRes] = await Invoice.aggregate([
      { $match: { user: userId, type: 'purchase_bill', status: { $ne: 'cancelled' }, ...dm } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const [expenseRes] = await Expense.aggregate([
      { $match: { user: userId, ...dm } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    const byMonth = await Invoice.aggregate([
      { $match: { user: userId, type: 'invoice', status: { $ne: 'cancelled' }, ...dm } },
      { $group: { _id: { $dateToString: { format: '%b %Y', date: '$date' } }, revenue: { $sum: '$totalAmount' } } },
      { $sort: { _id: 1 } }
    ]);

    const revenue = salesRes?.total || 0;
    const purchases = purchaseRes?.total || 0;
    const expenses = expenseRes?.total || 0;

    res.json({
      revenue, purchases, expenses,
      grossProfit: revenue - purchases,
      netProfit: revenue - purchases - expenses,
      byMonth: byMonth.map(m => ({ month: m._id, revenue: m.revenue, expenses: 0, profit: m.revenue })),
    });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Client ledger
router.get('/client-ledger/:clientId', auth, async (req, res) => {
  try {
    const invoices = await Invoice.find({ user: req.user.id, client: req.params.clientId, type: 'invoice' }).sort({ date: 1 });
    res.json(invoices);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Sales by month (dashboard use)
router.get('/sales-by-month', auth, async (req, res) => {
  try {
    const { year } = req.query;
    const y = parseInt(year) || new Date().getFullYear();
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const result = await Invoice.aggregate([
      { $match: { user: userId, type: 'invoice', status: { $ne: 'cancelled' }, date: { $gte: new Date(`${y}-01-01`), $lte: new Date(`${y}-12-31`) } } },
      { $group: { _id: { $month: '$date' }, sales: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { '_id': 1 } }
    ]);
    res.json(result);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
