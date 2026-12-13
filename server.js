import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '256kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const quizSchema = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      description: 'Exactly 30 multiple-choice questions generated from the notes.',
      items: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description: 'The multiple-choice question text.',
          },
          options: {
            type: 'array',
            description: 'Exactly 4 answer choices.',
            items: { type: 'string' },
          },
          correctIndex: {
            type: 'integer',
            description: 'Zero-based index (0 to 3) of the correct option.',
          },
        },
        required: ['question', 'options', 'correctIndex'],
      },
    },
  },
  required: ['questions'],
};

app.post('/api/quiz', async (req, res) => {
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

  if (!notes) {
    return res.status(400).json({ error: 'Please paste some notes first.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not set on the server. Add it to .env and restart.',
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      store: false,
      input: [
        'Generate exactly 30 distinct multiple-choice questions based on the study notes below.',
        'Keep questions and options concise. Each question must have 4 options and a valid correctIndex (0, 1, 2, or 3).',
        '',
        'Notes:',
        notes,
      ].join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: quizSchema,
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) {
      return res.status(502).json({ error: 'Gemini returned an empty response.' });
    }

    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return res.status(502).json({ error: 'Gemini returned an unexpected quiz format.' });
    }

    return res.json({ questions: parsed.questions.slice(0, 30) });
  } catch (err) {
    console.error('Quiz generation error:', err);
    return res.status(500).json({
      error: err?.message || 'Failed to generate quiz from Gemini.',
    });
  }
});

app.listen(PORT, () => {
  console.log(`Ballu-Quiz running at http://localhost:${PORT}`);
});
