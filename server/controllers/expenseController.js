const Expense = require('../models/Expense');
const User = require('../models/User');
const { sendNotification } = require('../utils/emailService');
const { analyzeExpenseAI } = require('../utils/aiUtils');

// Helper for filtering based on role
const getExpensesForUser = async (req) => {
    if (req.user.role === 'manager' || req.user.role === 'admin') {
        return Expense.find().populate('requestedBy', 'username email department');
    }
    return Expense.find({ requestedBy: req.user.id }).populate('requestedBy', 'username email department');
};

// 1. Fetch only pending expenses for the Manager Dashboard
exports.getPendingExpenses = async (req, res) => {
    try {
        const expenses = await Expense.find({ status: 'Pending' })
            .populate('requestedBy', 'username email department')
            .sort({ createdAt: -1 });
        res.json(expenses);
    } catch (err) {
        console.error("Pending Fetch Error:", err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// 2. Review Logic (Supports Rejection Reasons & Notifications)
exports.reviewExpense = async (req, res) => {
    try {
        const { status, rejectionReason } = req.body;
        let expense = await Expense.findById(req.params.id).populate('requestedBy', 'email username');
        if (!expense) return res.status(404).json({ msg: 'Expense not found' });

        expense.status = status;
        expense.actionTakenBy = req.user.id;
        if (status === 'Rejected') expense.rejectionReason = rejectionReason || 'N/A';
        await expense.save();

        const isApproved = status === 'Approved';
        const statusColor = isApproved ? '#10b981' : '#ef4444';
        const actionText = isApproved ? 'approved' : 'rejected';
        const employeeHtml = `
            <div style="font-family: sans-serif; border: 1px solid #e2e8f0; padding: 20px; border-radius: 10px;">
                <h2 style="color: ${statusColor};">Expense Update: ${status}</h2>
                <p>Your request for "<strong>${expense.title}</strong>" has been <strong>${actionText}</strong>.</p>
                ${!isApproved ? `<p><strong>Reason:</strong> ${rejectionReason}</p>` : ''}
            </div>`;
        await sendNotification(expense.requestedBy.email, `Expense Update: ${status}`, employeeHtml);
        res.json(expense);
    } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
};

// 3. Create Expense (Handles OCR Date/Payment & AI Anomaly)
exports.createExpense = async (req, res) => {
    try {
        const { title, originalAmount, amount, currency, expenseDate, paymentMethod } = req.body;
        const inputAmount = originalAmount || amount;
        const aiResult = await analyzeExpenseAI(title, inputAmount, currency || 'INR');
        
        const newExpense = new Expense({
            title, originalAmount: inputAmount, amount, currency: currency || 'INR',
            category: aiResult.category || 'Other',
            date: expenseDate || new Date(),
            paymentMethod: paymentMethod || 'Cash',
            requestedBy: req.user.id,
            isFlagged: aiResult.isFlagged || false,
            flagReason: aiResult.flagReason || null,
            receiptUrl: req.file ? req.file.path : null
        });await newExpense.save();

        // --- NEW: NOTIFY MANAGER ---
        try {
            const manager = await User.findOne({ role: 'manager' });
            if (manager) {
                const employee = await User.findById(req.user.id);
                const subject = `New Expense Request: ${title}`;
                const text = `
                    <h2>New Expense Submitted</h2>
                    <p><strong>Employee:</strong> ${employee.username}</p>
                    <p><strong>Amount:</strong> ₹${amount}</p>
                    <p>Please log in to the Manager Dashboard to review this request.</p>
                `;
                // Use your existing utility
                await sendNotification(manager.email, subject, text);
            }
        } catch (mailErr) {
            console.error("Manager notification failed:", mailErr);
        }

        res.status(201).json(newExpense);
    } catch (err) { 
        res.status(500).json({ msg: 'Server Error' }); 
    }
};

exports.getExpenses = async (req, res) => {
    try {
        const expenses = await getExpensesForUser(req);
        res.json(expenses);
    } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
};

exports.updateStatus = async (req, res) => {
    try {
        const { status, reason } = req.body; 
        let expense = await Expense.findById(req.params.id);
        expense.status = status;
        if (status === 'Rejected') expense.rejectionReason = reason;
        await expense.save();
        res.json(expense);
    } catch (err) { res.status(500).json({ msg: 'Server Error' }); }
};