require("dotenv").config();
const express = require("express");
const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

async function askAI(system, user) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.MODEL || "claude-sonnet-4-6",
      max_tokens: 1500,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "AI request failed");
  const text = data.content.map((b) => b.text || "").join("");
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
