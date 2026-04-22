const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const path = require('path');
const fs = require('fs');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

dotenv.config();
const app = express();

app.use(cors()); 
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Unified Route Mounting
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/expenses', require('./routes/expenseRoutes'));
app.use('/api/users', require('./routes/userRoutes')); 
app.use('/api/auditlogs', require('./routes/auditLogs'));
app.use('/api/admin', require('./routes/adminRoutes'));

const PORT = process.env.PORT || 5000;

// Prevents Web App crashes by checking if admin exists before seeding
const createInitialAdmin = async () => {
    try {
        const adminExists = await User.findOne({ email: 'cropspend@gmail.com' }); 
        if (!adminExists) {
            console.log("Generating the permanent Root Admin...");
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash('CropSpend123', salt); 
            const superAdmin = new User({
                username: 'System Administrator',
                email: 'cropspend@gmail.com',
                password: hashedPassword,
                department: 'Administration',
                role: 'admin',
                status: 'Approved' // 👈 Matches authRoutes.js security check
            });
            await superAdmin.save();
            console.log("✅ Root Admin created.");
        } else {
            console.log("ℹ️ Admin already exists. Skipping seed.");
        }
    } catch (err) {
        console.error("❌ Admin Seed Error:", err.message);
    }
};

// Start Sequence: Ensures DB is live before app accepts requests
connectDB().then(async () => {
    await createInitialAdmin(); 

    const publicDir = path.join(__dirname, 'public');
    if (fs.existsSync(path.join(publicDir, 'index.html'))) {
        app.use(express.static(publicDir));
    }

    // Single Listener for 0.0.0.0 (External/Mobile access)
    app.listen(PORT, '0.0.0.0', () => {
        const os = require('os');
        const ip = Object.values(os.networkInterfaces()).flat().find(i => i.family === 'IPv4' && !i.internal)?.address;
        console.log(`🚀 Server: http://localhost:${PORT}`);
        console.log(`📡 Mobile: http://${ip}:${PORT}/api`);
    });
});