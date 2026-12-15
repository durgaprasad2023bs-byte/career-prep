require("dotenv").config();
const express = require("express");
const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const MODEL = "gemini-3.5-flash-lite";

async function askAI(system, user) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing. Add it to your .env file.");
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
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
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch (err) {
    console.error("AI returned non-JSON:", text);
    throw new Error("AI response was not valid JSON. Please try again.");
  }
}

function route(path, handler) {
  app.post(path, async (req, res) => {
    try {
      res.json(await handler(req.body));
    } catch (e) {
      console.error(path, "->", e);
      res.status(e.status || 500).json({ error: e.message });
    }
  });
}

function bad(message) {
  const e = new Error(message);
  e.status = 400;
  return e;
}

route("/api/analyze", async ({ resume, role }) => {
  if (!resume || resume.length < 50) throw bad("Paste your full resume text.");
  return askAI(
    `You are a career coach for fresher software candidates. Reply ONLY with JSON in this shape:
{"score": number 0-100, "summary": string, "strengths": [string], "missing_skills": [string], "tips": [string]}`,
    `Target role: ${role || "Software Engineer (fresher)"}\n\nResume:\n${resume}`
  );
});

route("/api/questions", async ({ resume, role, missing_skills }) => {
  if (!resume || resume.length < 50) throw bad("Analyze your resume first.");
  return askAI(
    `You are a technical interviewer for fresher candidates. Ask 5 questions: 3 about skills and projects in the resume, 1 about a missing skill, 1 behavioral. Reply ONLY with JSON: {"questions": [string, string, string, string, string]}`,
    `Target role: ${role || "Software Engineer (fresher)"}\nMissing skills: ${(missing_skills || []).join(", ")}\n\nResume:\n${resume}`
  );
});

route("/api/feedback", async ({ role, question, answer }) => {
  if (!answer || answer.trim().length < 5) throw bad("Write your answer first.");
  return askAI(
    `You are a friendly interview coach for freshers. Judge the answer. Reply ONLY with JSON: {"score": number 0-10, "feedback": string, "better_answer": string}`,
    `Role: ${role || "Software Engineer (fresher)"}\nQuestion: ${question}\nCandidate answer: ${answer}`
  );
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log("Running on port " + port));
