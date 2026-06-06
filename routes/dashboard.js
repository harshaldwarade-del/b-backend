const router = require("express").Router();
const Invoice = require("../models/Invoice");
const Client = require("../models/Client");
const Item = require("../models/Item");
const Expense = require("../models/Expense");
const auth = require("../middleware/auth");
const mongoose = require("mongoose");

router.get("/", auth, async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const [
      totalInvoices,
      totalClients,
      totalItems,
      monthlyInvoices,
      overdueInvoices,
      recentInvoices,
      monthlyExpenses,
      lowStockItems,
      salesByMonth,
    ] = await Promise.all([
      Invoice.countDocuments({ user: userId, type: "invoice" }),
      Client.countDocuments({ user: userId }),
      Item.countDocuments({ user: userId }),
      Invoice.aggregate([
        {
          $match: {
            user: userId,
            type: "invoice",
            status: { $ne: "cancelled" },
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$totalAmount" },
            paid: { $sum: "$amountPaid" },
            count: { $sum: 1 },
          },
        },
      ]),
      Invoice.find({ user: userId, type: "invoice", status: "overdue" })
        .populate("client", "companyName")
        .limit(5),
      Invoice.find({ user: userId, type: "invoice" })
        .sort({ date: -1 })
        .limit(8)
        .populate("client", "companyName"),
      Expense.aggregate([
        {
          $match: {
            user: userId,
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      Item.find({ user: userId })
        .limit(100)
        .then((items) =>
          items
            .filter((i) => (i.currentStock ?? 0) <= (i.minStock ?? 0))
            .slice(0, 5),
        ),
      Invoice.aggregate([
        {
          $match: {
            user: userId,
            type: "invoice",
            status: { $ne: "cancelled" },
            date: { $gte: new Date(now.getFullYear(), 0, 1) },
          },
        },
        {
          $group: {
            _id: { month: { $month: "$date" } },
            sales: { $sum: "$totalAmount" },
          },
        },
        { $sort: { "_id.month": 1 } },
      ]),
    ]);

    res.json({
      stats: {
        totalInvoices,
        totalClients,
        totalItems,
        monthlyRevenue: monthlyInvoices[0]?.total || 0,
        monthlyPaid: monthlyInvoices[0]?.paid || 0,
        monthlyInvoiceCount: monthlyInvoices[0]?.count || 0,
        monthlyExpenses: monthlyExpenses[0]?.total || 0,
        overdueCount: overdueInvoices.length,
      },
      overdueInvoices,
      recentInvoices,
      salesByMonth,
      lowStockItems,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
