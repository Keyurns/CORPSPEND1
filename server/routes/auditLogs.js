const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const AuditLog = require('../models/AuditLog');

// @route   GET /api/auditlogs
router.get('/', auth, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ msg: 'Access denied. Admins only.' });
    }
    try {
        // Populates user details to match your Web Audit Log table
        const logs = await AuditLog.find()
            .populate('performedBy', ['username', 'email'])
            .sort({ createdAt: -1 });
            
        res.json(logs);
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

module.exports = router;