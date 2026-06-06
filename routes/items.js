const router = require('express').Router();
const Item = require('../models/Item');
const auth = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  try {
    const { search, type } = req.query;
    let query = { user: req.user.id };
    if (search) query.name = { $regex: search, $options: 'i' };
    if (type) query.type = type;
    const items = await Item.find(query).sort({ name: 1 });
    res.json(items);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/', auth, async (req, res) => {
  try {
    const item = await Item.create({ ...req.body, user: req.user.id, currentStock: req.body.openingStock || 0 });
    res.status(201).json(item);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const item = await Item.findOne({ _id: req.params.id, user: req.user.id });
    if (!item) return res.status(404).json({ message: 'Not found' });
    res.json(item);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const item = await Item.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, req.body, { new: true });
    if (!item) return res.status(404).json({ message: 'Not found' });
    res.json(item);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    await Item.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
