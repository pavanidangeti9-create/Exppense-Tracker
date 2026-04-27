import { GoogleGenAI } from "@google/genai";
import { Transaction } from "../lib/firebase";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function getSavingsInsights(transactions: Transaction[], currentMonth: number, currentYear: number) {
  if (!process.env.GEMINI_API_KEY) {
    return "AI Insights are currently unavailable. Please check back later.";
  }

  const summary = transactions.reduce((acc, t) => {
    if (t.type === 'expense') {
      acc.expenses[t.category] = (acc.expenses[t.category] || 0) + t.amount;
      acc.totalExpense += t.amount;
    } else {
      acc.totalIncome += t.amount;
    }
    return acc;
  }, { totalIncome: 0, totalExpense: 0, expenses: {} as Record<string, number> });

  const prompt = `
    You are a professional financial advisor. Analyze this user's spending data for ${currentMonth + 1}/${currentYear}:
    
    Total Income: ₹${summary.totalIncome.toFixed(2)}
    Total Expenses: ₹${summary.totalExpense.toFixed(2)}
    
    Expense Breakdown (in Indian Rupees ₹):
    ${Object.entries(summary.expenses).map(([cat, amt]) => `- ${cat}: ₹${amt.toFixed(2)}`).join('\n')}
    
    Please provide:
    1. A brief summary of their current financial health.
    2. Specific, actionable advice on how they can increase their savings based on their biggest expense categories.
    3. A realistic savings goal for the next month.
    
    Keep the tone encouraging, professional, and concise. Use markdown for formatting and represent all money in Indian Rupees (₹).
  `;

  try {
    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    return result.text || "No insights generated.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Sorry, I couldn't generate insights at this moment. Try again later.";
  }
}
