import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = 3000;

app.post('/api/ai/assistant', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets to enable AI Intelligence.',
      });
      return;
    }

    const { prompt, fleetContext } = req.body as {
      prompt?: string;
      fleetContext?: unknown;
    };

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'A prompt is required.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `You are the RouteIQ Fleet & Operations Intelligence Assistant inside an enterprise logistics command center.
Analyze the provided real-time fleet context (routes, delays, vehicles, drivers, maintenance, fuel, and hubs) and give concise, actionable, executive-ready answers.
Use structured bullet points and include exact Route IDs, Vehicle IDs, Corridor names, Hub codes, and metrics from the context when relevant. Keep answers crisp and operational.`;

    const contents = `Fleet Operational Context (JSON):
${JSON.stringify(fleetContext ?? {}, null, 2)}

Dispatcher Question:
${prompt.trim()}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    res.json({
      reply: response.text ?? 'No analysis returned.',
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to query Gemini AI service.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RouteIQ server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
