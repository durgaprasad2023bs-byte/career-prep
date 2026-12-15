require("dotenv").config();
const express = require("express");
const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

async function askAI(system, user) {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "AI request failed");
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

app.post("/api/analyze", async (req, res) => {
  const { resume, role } = req.body;
  if (!resume || resume.length < 50)
    return res.status(400).json({ error: "Paste your full resume text." });
  try {
    const out = await askAI(
      `You are a career coach for fresher software candidates. Reply ONLY with JSON in this shape:
{"score": number 0-100, "summary": string, "strengths": [string], "missing_skills": [string], "tips": [string]}`,
      `Target role: ${role || "Software Engineer (fresher)"}\n\nResume:\n${resume}`
    );
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log("Running on port " + port));
