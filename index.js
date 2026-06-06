const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((url) => url.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, mobile apps, same-machine)
      if (!origin) return callback(null, true);
      // Allow any localhost port in development
      if (
        origin.startsWith("http://localhost") ||
        origin.startsWith("http://127.0.0.1")
      ) {
        return callback(null, true);
      }
      // Check against allowed origins list
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/clients", require("./routes/clients"));
app.use("/api/vendors", require("./routes/vendors"));
app.use("/api/items", require("./routes/items"));
app.use("/api/invoices", require("./routes/invoices"));
app.use("/api/quotations", require("./routes/quotations"));
app.use("/api/proformas", require("./routes/proformas"));
app.use("/api/purchase-orders", require("./routes/purchaseOrders"));
app.use("/api/purchase-bills", require("./routes/purchaseBills"));
app.use("/api/delivery-challans", require("./routes/deliveryChallans"));
app.use("/api/credit-notes", require("./routes/creditNotes"));
app.use("/api/debit-notes", require("./routes/debitNotes"));
app.use("/api/expenses", require("./routes/expenses"));
app.use("/api/reports", require("./routes/reports"));
app.use("/api/settings", require("./routes/settings"));
app.use("/api/dashboard", require("./routes/dashboard"));

// danger route
app.use("/api/danger-zone", require("./routes/dangerZone"));

// MongoDB connect
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/invoiceapp";
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB error:", err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
