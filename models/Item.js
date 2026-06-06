const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  description: { type: String },
  type: { type: String, enum: ['product', 'service'], default: 'product' },
  hsnCode: { type: String },
  sacCode: { type: String },
  unit: { type: String, default: 'Nos' },
  saleRate: { type: Number, required: true, default: 0 },
  purchaseRate: { type: Number, default: 0 },
  taxRate: { type: Number, default: 18 },
  taxType: { type: String, enum: ['GST', 'IGST', 'VAT', 'None'], default: 'GST' },
  cessRate: { type: Number, default: 0 },
  currentStock: { type: Number, default: 0 },
  minStock: { type: Number, default: 0 },
  openingStock: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Item', itemSchema);
