import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Lazily initialize the Google GenAI client to handle missing keys gracefully
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in the environment variables. Please configure it in the AI Studio Secrets panel.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));

// API: Health probe
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    hasApiKey: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

// API: Generate Questions & Hypotheses before analysis
app.post("/api/gemini/generate-questions", async (req, res) => {
  try {
    const { datasetSummary } = req.body;
    if (!datasetSummary) {
      res.status(400).json({ error: "Missing datasetSummary in request body." });
      return;
    }

    const ai = getGeminiClient();
    const prompt = `
You are an expert Data Scientist acting as an automated Exploratory Data Analysis (EDA) assistant.
Your task is to generate 5 highly meaningful, specific analytical questions and matching formal hypotheses about the uploaded dataset.

Here is the structural and statistical summary of the dataset:
${JSON.stringify(datasetSummary, null, 2)}

Requirements for your JSON response:
1. Generate exactly 5 relevant, insightful questions.
2. For each question, hypothesize what the data might show and specify which variables are involved.
3. Classify the analytical theme (e.g., "Distribution", "Correlation", "Comparison", "Trend", "Anomaly").
4. Return your response strictly in the following JSON schema:
[
  {
    "id": "q1",
    "theme": "Theme description",
    "question": "The specific analytical question, e.g., 'Does passenger class significantly affect survival rates?'",
    "hypothesis": "The formal hypothesis to test, e.g., 'First-class passengers have a statistically higher rate of survival compared to third-class.'",
    "variables": ["col1", "col2"],
    "suggestedPlot": "Suggested plot type, e.g., Split Box Plot, Grouped Bar Chart, Scatter Plot with Trend"
  },
  ...
]

Ensure the JSON is strictly valid, and your responses are tailored dynamically to the column names and statistics provided. Do not wrap the JSON in markdown blocks like \`\`\`json. Return only the raw JSON.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text?.trim() || "[]";
    res.json(JSON.parse(text));
  } catch (error: any) {
    console.error("Error in generate-questions:", error);
    res.status(500).json({
      error: error.message || "Failed to generate questions. Ensure GEMINI_API_KEY is configured under Settings > Secrets.",
    });
  }
});

// API: Explain Patterns, Trends or Anomalies
app.post("/api/gemini/explain-pattern", async (req, res) => {
  try {
    const { datasetSummary, patternDetails } = req.body;
    if (!datasetSummary || !patternDetails) {
      res.status(400).json({ error: "Missing datasetSummary or patternDetails in request body." });
      return;
    }

    const ai = getGeminiClient();
    const prompt = `
You are a Staff Data Scientist. A user is performing Exploratory Data Analysis on a dataset.
They want you to explain an observed pattern, correlation, or anomaly.

Dataset Schema & Statistics:
${JSON.stringify(datasetSummary, null, 2)}

Query details:
- Analyzed columns: ${JSON.stringify(patternDetails.columns)}
- Plot details: ${patternDetails.plotType}
- Statistical / correlation findings: ${patternDetails.findings}
- Specific user interest: ${patternDetails.userNotes || "General explanation of values, outliers, or implications"}

Please provide a highly informative, professional data science commentary in markdown.
Your commentary should address:
1. **Visual & Statistical Interpretation**: What does this trend actually indicate mathematically?
2. **Real-World Business/Domain Relevance**: What is the logical cause behind this grouping or correlation in this domain?
3. **Actionable Preprocessing or Modeling Recommendations**: How should a machine learning model handle this (e.g., log transformation, binning, interaction terms)?
4. **Anomalies**: Are there any outlier observations or noise values visible here?

Keep your tone professional, clear, and domain-literate. Output maximum 4-5 paragraphs.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ explanation: response.text });
  } catch (error: any) {
    console.error("Error in explain-pattern:", error);
    res.status(500).json({
      error: error.message || "Failed to generate pattern explanation. Ensure GEMINI_API_KEY is active.",
    });
  }
});

// API: AI Copilot General Data Chat
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { datasetSummary, messages } = req.body;
    if (!datasetSummary || !messages) {
      res.status(400).json({ error: "Missing parameters." });
      return;
    }

    const ai = getGeminiClient();

    // Prepare system instruction stating the role and the dataset details
    const instructions = `
You are an expert interactive AI Data Science Copilot.
You are helping the user conduct an Exploratory Data Analysis (EDA) on their current dataset.
Always base your advice, formulas, code, and insights on the context of this dataset:

=== DATASET SCHEMA & METADATA ===
${JSON.stringify(datasetSummary, null, 2)}
=================================

Rules:
1. Answer all data questions directly but within the specific context of these columns, types, and counts.
2. If they ask about python code, provide pristine Pandas/Matplotlib/Seaborn/Scikit-learn snippets that fit these variables perfectly.
3. Be helpful, concise, and professional. Point out if columns have high missing values or possible collinearity.
4. Keep answers readable and formatted in elegant Markdown.
`;

    // Process chat history
    const formattedMessages = messages.map((m: any) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    // Add instructions as systemInstruction in config
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: formattedMessages,
      config: {
        systemInstruction: instructions,
      },
    });

    res.json({ message: response.text });
  } catch (error: any) {
    console.error("Error in chat:", error);
    res.status(500).json({
      error: error.message || "Failed to communicate with Gemini Copilot. Make sure GEMINI_API_KEY is configured.",
    });
  }
});

// Start our full-stack service
async function startServer() {
  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production from dist
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`EDA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
