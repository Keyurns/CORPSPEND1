const mongoose = require('mongoose');

// Optimization: Force DNS to avoid Atlas SRV timeouts on local networks
try {
  require('dns').setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

const connectDB = async () => {
  const srvURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/crospend';
  const options = { useNewUrlParser: true, useUnifiedTopology: true };

  try {
    console.log(`Attempting to connect to MongoDB...`);
    const conn = await mongoose.connect(srvURI, options);
    
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn; 
  } catch (error) {
    console.error('MongoDB Connection Error:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;