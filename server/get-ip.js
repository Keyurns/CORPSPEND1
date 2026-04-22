const os = require('os');
const fs = require('fs');

const interfaces = os.networkInterfaces();
let localIp = 'localhost';

for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
            localIp = iface.address;
            break;
        }
    }
}

// Ensure the port is 5000 to match the Express server
const content = `export const API_URL = 'http://${localIp}:5000/api';\n`;

// Absolute path to your Mobile constants folder
const outputPath = 'C:/Users/keyur/OneDrive/Desktop/NAFIntenship/CROPSpend/CorpSpendMobile/constants/Config.js';

try {
    fs.writeFileSync(outputPath, content);
    console.log(`🚀 Success! Mobile now pointing to: http://${localIp}:5000/api`);
} catch (err) {
    console.error("❌ Path Error: Could not write to Config.js. Check the path string.");
}