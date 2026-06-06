const router = require("express").Router();
const auth = require("../middleware/auth");
const Invoice = require("../models/Invoice");
const Client = require("../models/Client");
const Vendor = require("../models/Vendor");
const Item = require("../models/Item");
const Expense = require("../models/Expense");
const User = require("../models/User");

router.post("/all-data", auth, async (req, res) => {
  try {
    const { confirmText } = req.body;
    if (confirmText !== "DELETE MY DATA") {
      return res
        .status(400)
        .json({ message: "Confirmation text does not match." });
    }
    const uid = req.user.id;
    await Promise.all([
      Invoice.deleteMany({ user: uid }),
      Client.deleteMany({ user: uid }),
      Vendor.deleteMany({ user: uid }),
      Item.deleteMany({ user: uid }),
      Expense.deleteMany({ user: uid }),
    ]);
    res.json({
      message: "All data deleted successfully. Your account remains active.",
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/account", auth, async (req, res) => {
  try {
    const { confirmText } = req.body;
    if (confirmText !== "DELETE MY ACCOUNT") {
      return res
        .status(400)
        .json({ message: "Confirmation text does not match." });
    }
    const uid = req.user.id;
    await Promise.all([
      Invoice.deleteMany({ user: uid }),
      Client.deleteMany({ user: uid }),
      Vendor.deleteMany({ user: uid }),
      Item.deleteMany({ user: uid }),
      Expense.deleteMany({ user: uid }),
      User.findByIdAndDelete(uid),
    ]);
    res.json({ message: "Account and all data deleted." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
