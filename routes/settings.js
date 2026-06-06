const router = require("express").Router();
const User = require("../models/User");
const auth = require("../middleware/auth");

router.get("/", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    const u = user.toObject();

    // Re-expand address string → object for the frontend form
    const parts = (u.address || "").split(", ");
    u.address = {
      street: parts[0] || "",
      city: parts[1] || "",
      state: parts[2] || "",
      pincode: parts[3] || "",
      country: parts[4] || "India",
    };

    // Re-expand bank fields → object for the frontend form
    u.bank = {
      accountName: u.ownerName || "",
      accountNumber: u.bankAccountNo || "",
      bankName: u.bankName || "",
      ifsc: u.bankIfsc || "",
      branch: u.bankBranch || "",
      upiId: u.upiId || "",
    };

    res.json(u);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put("/", auth, async (req, res) => {
  try {
    const { password, address, bank, ...rest } = req.body;

    const flatUpdates = { ...rest };

    // Flatten address object → string to match User schema
    if (address && typeof address === "object") {
      flatUpdates.address = [
        address.street,
        address.city,
        address.state,
        address.pincode,
        address.country,
      ]
        .filter(Boolean)
        .join(", ");
    }

    // Flatten bank object → individual User schema fields
    if (bank && typeof bank === "object") {
      flatUpdates.bankName = bank.bankName;
      flatUpdates.bankAccountNo = bank.accountNumber;
      flatUpdates.bankIfsc = bank.ifsc;
      flatUpdates.bankBranch = bank.branch;
      flatUpdates.upiId = bank.upiId;
    }

    const user = await User.findByIdAndUpdate(req.user.id, flatUpdates, {
      new: true,
    }).select("-password");

    // Return the same shaped object as GET so frontend stays in sync
    const u = user.toObject();
    const parts = (u.address || "").split(", ");
    u.address = {
      street: parts[0] || "",
      city: parts[1] || "",
      state: parts[2] || "",
      pincode: parts[3] || "",
      country: parts[4] || "India",
    };
    u.bank = {
      accountName: u.ownerName || "",
      accountNumber: u.bankAccountNo || "",
      bankName: u.bankName || "",
      ifsc: u.bankIfsc || "",
      branch: u.bankBranch || "",
      upiId: u.upiId || "",
    };

    res.json(u);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
