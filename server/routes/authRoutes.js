const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const upload = require('../middleware/upload');

// Inside server/routes/authRoutes.js -> router.post('/login')
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        let user = await User.findOne({ email: email.trim().toLowerCase() });
        
        if (!user) return res.status(400).json({ msg: 'Invalid Credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ msg: 'Invalid Credentials' });

        const payload = { user: { id: user.id, role: user.role } };
        jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: 360000 }, (err, token) => {
            if (err) throw err;
            res.json({ 
                token, 
                role: user.role, 
                username: user.username,
                // ENSURE THIS KEY IS RETURNED FOR THE WEB VERSION
                profilePicUrl: user.profilePicUrl 
            });
        });
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

router.get('/users/pending', async (req, res) => {
    try {
        const users = await User.find({ status: 'Pending' }).select('-password');
        res.json(users);
    } catch (err) { res.status(500).send('Server Error'); }
});

router.put('/users/approve/:id', async (req, res) => {
    try {
        const { status, role } = req.body; 
        let user = await User.findById(req.params.id);
        user.status = status;
        if (status === 'Active') user.role = role || 'employee';
        await user.save();
        res.json({ msg: 'Updated' });
    } catch (err) { res.status(500).send('Server Error'); }
});

module.exports = router;