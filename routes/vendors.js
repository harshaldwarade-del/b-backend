const router = require('express').Router();
const Vendor = require('../models/Vendor');
const auth = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  try {
    const { search } = req.query;
    let query = { user: req.user.id };
    if (search) query.companyName = { $regex: search, $options: 'i' };
    const vendors = await Vendor.find(query).sort({ companyName: 1 });
    res.json(vendors);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/', auth, async (req, res) => {
  try {
    const vendor = await Vendor.create({ ...req.body, user: req.user.id });
    res.status(201).json(vendor);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const vendor = await Vendor.findOne({ _id: req.params.id, user: req.user.id });
    if (!vendor) return res.status(404).json({ message: 'Not found' });
    res.json(vendor);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const vendor = await Vendor.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, req.body, { new: true });
    if (!vendor) return res.status(404).json({ message: 'Not found' });
    res.json(vendor);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    await Vendor.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
