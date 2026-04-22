const { GoogleGenerativeAI } = require("@google/generative-ai");

// Initialize the Gemini API with your key from .env
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const analyzeExpenseAI = async (title, amount, currency) => {
    try {
        // Use the gemini-1.5-flash model (it's fast and free-tier friendly)
        const model = genAI.getGenerativeModel({ 
            model: "gemini-1.5-flash",
            generationConfig: { responseMimeType: "application/json" } // Forces JSON output
        });

        const prompt = `
        You are an expert corporate accountant. Analyze the following employee expense.
        Merchant/Title: "${title}"
        Amount: ${amount} ${currency}

        Strictly use this exact JSON schema:
        {
            "category": "Choose exactly one: ['Travel', 'Food', 'Software', 'Equipment', 'Office Supplies', 'Other']",
            "isFlagged": boolean,
            "flagReason": "A brief explanation if flagged, otherwise null."
        }
        
        Rules:
        1. If the purchase looks like a personal luxury or entertainment (e.g., Gaming, Jewelry), set isFlagged to true.
        2. If the amount is unusually high for the category, set isFlagged to true.
        `;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Parse the JSON string returned by Gemini
        const aiData = JSON.parse(text);
        
        return {
            category: aiData.category || 'Other',
            isFlagged: aiData.isFlagged || false,
            flagReason: aiData.flagReason || null
        };

    } catch (error) {
        console.error("Gemini AI Analysis failed:", error.message);
        // Safety Fallback
        return { 
            category: 'Other', 
            isFlagged: true, 
            flagReason: 'AI service temporarily unavailable. Manual review required.' 
        };
    }
};

module.exports = { analyzeExpenseAI };