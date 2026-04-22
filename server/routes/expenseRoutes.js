const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const upload = require('../middleware/upload'); 
const expenseController = require('../controllers/expenseController'); 
const User = require('../models/User');
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail', 
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

router.post('/', [auth, upload.single('receipt')], expenseController.createExpense);
router.get('/', auth, expenseController.getExpenses);
router.get('/pending', auth, expenseController.getPendingExpenses);
router.put('/review/:id', auth, expenseController.reviewExpense);
router.put('/approve/:id', auth, expenseController.updateStatus);

router.post('/email-report', auth, async (req, res) => {
    try {
        const { csvData, filterName, recipientEmail } = req.body;
        if (!recipientEmail) return res.status(400).json({ msg: 'Recipient email is required' });

        const user = await User.findById(req.user.id);
        const senderName = user ? user.username : 'A CROPSPEND team member';
        const dateStr = new Date().toISOString().split('T')[0];
        
        await transporter.sendMail({
            from: `"CROPSPEND Reports" <${process.env.EMAIL_USER}>`,
            to: recipientEmail, 
            subject: `CROPSPEND Expense Report: ${filterName} (${dateStr})`,
            text: `Hello,\n\n${senderName} has shared an expense report.\n\nBest regards,\nCROPSPEND System`,
            attachments: [{ filename: `Report_${filterName}_${dateStr}.csv`, content: csvData }]
        });
        res.json({ msg: 'Report emailed successfully' });
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

module.exports = router;