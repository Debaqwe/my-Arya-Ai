import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from '@google/genai';
import {
  AAIYRA_TOOL_DECLARATIONS,
  CURATED_FEMALE_VOICES,
  DEFAULT_AAIYRA_VOICE,
  buildAaiyraSystemInstruction,
} from './src/server/aaiyraConfig.ts';
import {
  buildOdiaSpeechStyle,
  needsOdiaRectification,
  rectifyOdiaText,
  streamRectifiedOdiaPcm,
} from './src/server/odiaPronunciation.ts';
import { executeAaiyraTool } from './src/server/toolExecutor.ts';
import type {
  ClientDeviceTelemetry,
  ContactItem,
  EmotionState,
  LanguageMode,
  VoiceStyle,
} from './src/types/aaiyra.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared default Gemini client for fast Odia phonetic text rectification
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || 'missing-api-key',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta clients for Live API (BidiGenerateContent) and Gemini 3.8 TTS
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || 'missing-api-key',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || 'missing-api-key',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface LiveClientState {
  languageMode: LanguageMode;
  voiceStyle: VoiceStyle;
  voiceName: string;
  emotion: EmotionState;
  odiaRectifierEnabled: boolean;
  contacts: ContactItem[];
  contactsEnabled: boolean;
  telemetry: ClientDeviceTelemetry;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function extractCompleteSentences(buffer: string): { sentences: string[]; remainder: string } {
  const sentences: string[] = [];
  let cursor = 0;
  // Split cleanly on Odia danda (।), Devanagari danda, period, exclamation, or question mark followed by space/end
  const regex = /([।.!?]+)(?:\s+|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(buffer)) !== null) {
    const endIdx = match.index + match[1].length;
    const candidate = buffer.slice(cursor, endIdx).trim();
    if (candidate.length >= 6) {
      sentences.push(candidate);
      cursor = regex.lastIndex;
    }
  }
  return { sentences, remainder: buffer.slice(cursor) };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // List curated Indian-tuned female voices (enriched with Indian female voices from liveAi.voices.list)
  app.get('/api/voices', async (_req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.json({ voices: CURATED_FEMALE_VOICES });
      }
      const listed = await liveAi.voices.list({
        type: ['prebuilt'],
        language_code: ['en-IN', 'bn-IN', 'hi-IN'],
        gender: ['female'],
        page_size: 40,
      });
      const apiVoices = (listed.voices ?? [])
        .filter((v) => Boolean(v.id))
        .map((v) => ({
          id: v.id ?? '',
          displayName: v.display_name ? `${v.display_name} (${v.accent ?? 'India'})` : (v.id ?? 'Voice'),
          description: v.description ?? 'Natural Indian conversational female voice',
          accent: v.accent ?? v.language_code ?? 'India',
        }));

      const seen = new Set(CURATED_FEMALE_VOICES.map((v) => v.id));
      const merged = [
        ...CURATED_FEMALE_VOICES,
        ...apiVoices.filter((v) => !seen.has(v.id)).slice(0, 8),
      ];
      return res.json({ voices: merged });
    } catch {
      return res.json({ voices: CURATED_FEMALE_VOICES });
    }
  });

  // Natural female Odia/multilingual TTS with AI Odia phonetic rectification
  app.post('/api/tts', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
        });
      }
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const voiceName =
        typeof req.body?.voiceName === 'string' && req.body.voiceName.trim()
          ? req.body.voiceName.trim()
          : DEFAULT_AAIYRA_VOICE;
      const languageMode: LanguageMode =
        req.body?.languageMode === 'odia' ||
        req.body?.languageMode === 'odia_english' ||
        req.body?.languageMode === 'english' ||
        req.body?.languageMode === 'hindi' ||
        req.body?.languageMode === 'auto'
          ? req.body.languageMode
          : 'odia_english';
      const voiceStyle: VoiceStyle =
        typeof req.body?.voiceStyle === 'string'
          ? (req.body.voiceStyle as VoiceStyle)
          : 'sweet_friendly';
      const emotion: EmotionState =
        typeof req.body?.emotion === 'string' ? (req.body.emotion as EmotionState) : 'calm';
      const shouldRectify = req.body?.rectifyOdia !== false;

      if (!rawText) {
        return res.status(400).json({ error: 'Text is required for speech synthesis.' });
      }

      const rectifiedText =
        shouldRectify && needsOdiaRectification(rawText, languageMode)
          ? await rectifyOdiaText(ai, rawText, languageMode)
          : rawText;

      const style =
        typeof req.body?.style === 'string' && req.body.style.trim() && !shouldRectify
          ? req.body.style.trim()
          : buildOdiaSpeechStyle(voiceStyle, emotion, languageMode);

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: rectifiedText,
                speechMetadata: { style },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'No audio returned by TTS model.' });
      }
      return res.json({
        audioWavBase64: base64Audio,
        mimeType: 'audio/wav',
        rectifiedText,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      console.error('[TTS error]', message);
      return res.status(500).json({ error: message });
    }
  });

  // Mount Vite dev middleware in dev or serve dist in prod
  const distPath = path.resolve(__dirname, 'dist');
  const shouldServeStatic =
    IS_PROD || (process.env.NODE_ENV !== 'development' && fs.existsSync(distPath));

  if (!shouldServeStatic) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname === '/ws/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (clientWs) => {
    let geminiSession: Session | null = null;
    let isClosing = false;
    let sessionPromise: Promise<Session> | null = null;

    const clientState: LiveClientState = {
      languageMode: 'odia_english',
      voiceStyle: 'sweet_friendly',
      voiceName: DEFAULT_AAIYRA_VOICE,
      emotion: 'calm',
      odiaRectifierEnabled: true,
      contacts: [],
      contactsEnabled: true,
      telemetry: {
        batteryLevel: null,
        batteryCharging: null,
        volume: 85,
        timezone: 'Asia/Kolkata',
      },
    };

    // Sentence-streaming rectified Odia TTS queue with instant barge-in abort
    let transcriptBuffer = '';
    let turnHadTranscript = false;
    let fallbackRawAudioChunks: string[] = [];
    let ttsQueue: string[] = [];
    let isDrainingTts = false;
    let currentTtsAbort: AbortController | null = null;

    const isRectifiedOdiaActive = () =>
      clientState.odiaRectifierEnabled &&
      (clientState.languageMode === 'odia' || clientState.languageMode === 'odia_english');

    const abortRectifiedTts = () => {
      ttsQueue = [];
      transcriptBuffer = '';
      fallbackRawAudioChunks = [];
      turnHadTranscript = false;
      if (currentTtsAbort) {
        currentTtsAbort.abort();
        currentTtsAbort = null;
      }
    };

    const drainRectifiedTtsQueue = async () => {
      if (isDrainingTts || isClosing) return;
      isDrainingTts = true;

      try {
        while (ttsQueue.length > 0 && !isClosing && clientWs.readyState === WebSocket.OPEN) {
          const nextSentence = ttsQueue.shift();
          if (!nextSentence) continue;

          const controller = new AbortController();
          currentTtsAbort = controller;

          try {
            const rectified = await rectifyOdiaText(ai, nextSentence, clientState.languageMode);
            if (controller.signal.aborted || isClosing) break;

            if (rectified) {
              sendJson(clientWs, {
                type: 'output_transcript_rectified',
                text: rectified,
              });

              await streamRectifiedOdiaPcm({
                ttsAi,
                text: rectified,
                voiceName: clientState.voiceName,
                voiceStyle: clientState.voiceStyle,
                emotion: clientState.emotion,
                languageMode: clientState.languageMode,
                signal: controller.signal,
                onPcmChunk: (pcmBase64) => {
                  if (!controller.signal.aborted && !isClosing) {
                    sendJson(clientWs, { type: 'audio', data: pcmBase64 });
                  }
                },
              });
            }
          } catch (err) {
            if (!controller.signal.aborted) {
              console.error('[Rectified Odia TTS chunk error]', err instanceof Error ? err.message : err);
            }
          } finally {
            if (currentTtsAbort === controller) {
              currentTtsAbort = null;
            }
          }
        }
      } finally {
        isDrainingTts = false;
        if (ttsQueue.length > 0 && !isClosing) {
          void drainRectifiedTtsQueue();
        }
      }
    };

    const enqueueRectifiedSentence = (sentence: string) => {
      const cleaned = sentence.trim();
      if (!cleaned) return;
      ttsQueue.push(cleaned);
      void drainRectifiedTtsQueue();
    };

    const connectGeminiLive = async () => {
      if (!process.env.GEMINI_API_KEY) {
        sendJson(clientWs, {
          type: 'error',
          message: 'Gemini API key is missing. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      try {
        sessionPromise = liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: clientState.voiceName },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [{ functionDeclarations: AAIYRA_TOOL_DECLARATIONS }],
            systemInstruction: buildAaiyraSystemInstruction(
              clientState.languageMode,
              clientState.voiceStyle
            ),
          },
          callbacks: {
            onopen: () => {
              sendJson(clientWs, { type: 'session_ready' });
            },
            onmessage: async (message: LiveServerMessage) => {
              if (isClosing || clientWs.readyState !== WebSocket.OPEN) return;

              const content = message.serverContent;
              if (content?.interrupted) {
                abortRectifiedTts();
                sendJson(clientWs, { type: 'interrupted' });
              }

              if (content?.inputTranscription?.text) {
                sendJson(clientWs, {
                  type: 'input_transcript',
                  text: content.inputTranscription.text,
                });
              }

              const useRectifier = isRectifiedOdiaActive();

              if (content?.outputTranscription?.text) {
                const chunkText = content.outputTranscription.text;
                if (useRectifier) {
                  turnHadTranscript = true;
                  fallbackRawAudioChunks = [];
                  transcriptBuffer += chunkText;
                  const { sentences, remainder } = extractCompleteSentences(transcriptBuffer);
                  transcriptBuffer = remainder;
                  for (const sentence of sentences) {
                    enqueueRectifiedSentence(sentence);
                  }
                } else {
                  sendJson(clientWs, {
                    type: 'output_transcript',
                    text: chunkText,
                  });
                }
              }

              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  if (useRectifier) {
                    // Keep fallback audio only in case the model didn't emit outputTranscription
                    if (!turnHadTranscript && fallbackRawAudioChunks.length < 40) {
                      fallbackRawAudioChunks.push(part.inlineData.data);
                    }
                  } else {
                    sendJson(clientWs, {
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }
                }
              }

              if (content?.turnComplete) {
                if (useRectifier) {
                  const leftover = transcriptBuffer.trim();
                  transcriptBuffer = '';
                  if (leftover) {
                    enqueueRectifiedSentence(leftover);
                  } else if (!turnHadTranscript && fallbackRawAudioChunks.length > 0) {
                    // Flush fallback audio if the turn had no transcript
                    for (const rawChunk of fallbackRawAudioChunks) {
                      sendJson(clientWs, { type: 'audio', data: rawChunk });
                    }
                  }
                  fallbackRawAudioChunks = [];
                  turnHadTranscript = false;
                }
                sendJson(clientWs, { type: 'turn_complete' });
              }

              const functionCalls = message.toolCall?.functionCalls ?? [];
              if (functionCalls.length > 0 && geminiSession) {
                sendJson(clientWs, {
                  type: 'tool_running',
                  names: functionCalls.map((c) => c.name).filter(Boolean),
                });

                const functionResponses: Array<{
                  id?: string;
                  name?: string;
                  response: Record<string, unknown>;
                }> = [];

                for (const call of functionCalls) {
                  const toolName = call.name ?? '';
                  const toolArgs = (call.args ?? {}) as Record<string, unknown>;
                  const outcome = await executeAaiyraTool(toolName, toolArgs, {
                    contacts: clientState.contacts,
                    contactsEnabled: clientState.contactsEnabled,
                    telemetry: clientState.telemetry,
                  });

                  if (outcome.emotionUpdate) {
                    clientState.emotion = outcome.emotionUpdate.emotion;
                    clientState.voiceStyle = outcome.emotionUpdate.voiceStyle;
                    sendJson(clientWs, {
                      type: 'emotion_update',
                      ...outcome.emotionUpdate,
                    });
                  }
                  if (typeof outcome.volumeUpdate === 'number') {
                    sendJson(clientWs, {
                      type: 'volume_update',
                      level: outcome.volumeUpdate,
                    });
                  }
                  if (outcome.openSettingsSection) {
                    sendJson(clientWs, {
                      type: 'open_settings',
                      section: outcome.openSettingsSection,
                    });
                  }
                  if (outcome.actionCard) {
                    sendJson(clientWs, {
                      type: 'action_card',
                      card: outcome.actionCard,
                    });
                  }

                  functionResponses.push({
                    id: call.id,
                    name: toolName,
                    response: outcome.response,
                  });
                }

                try {
                  geminiSession.sendToolResponse({ functionResponses });
                } catch (err) {
                  console.error('[sendToolResponse error]', err);
                }
              }
            },
            onerror: (err: unknown) => {
              const msg =
                err && typeof err === 'object' && 'message' in err
                  ? String((err as { message: unknown }).message)
                  : 'Gemini Live connection error.';
              console.error('[Gemini Live onerror]', msg);
              sendJson(clientWs, { type: 'error', message: msg });
            },
            onclose: (event: unknown) => {
              if (!isClosing) {
                abortRectifiedTts();
                const reason =
                  event && typeof event === 'object' && 'reason' in event
                    ? String((event as { reason: unknown }).reason)
                    : '';
                sendJson(clientWs, {
                  type: 'session_closed',
                  reason: reason || 'Live session ended.',
                });
              }
            },
          },
        });

        geminiSession = await sessionPromise;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to start Gemini Live session.';
        console.error('[Gemini Live connect error]', msg);
        sendJson(clientWs, { type: 'error', message: msg });
      }
    };

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;

        if (msg.type === 'start') {
          if (typeof msg.languageMode === 'string') {
            clientState.languageMode = msg.languageMode as LanguageMode;
          }
          if (typeof msg.voiceStyle === 'string') {
            clientState.voiceStyle = msg.voiceStyle as VoiceStyle;
          }
          if (typeof msg.voiceName === 'string' && msg.voiceName.trim()) {
            clientState.voiceName = msg.voiceName.trim();
          }
          if (typeof msg.odiaRectifierEnabled === 'boolean') {
            clientState.odiaRectifierEnabled = msg.odiaRectifierEnabled;
          }
          if (Array.isArray(msg.contacts)) {
            clientState.contacts = msg.contacts as ContactItem[];
          }
          if (typeof msg.contactsEnabled === 'boolean') {
            clientState.contactsEnabled = msg.contactsEnabled;
          }
          if (msg.telemetry && typeof msg.telemetry === 'object') {
            clientState.telemetry = {
              ...clientState.telemetry,
              ...(msg.telemetry as Partial<ClientDeviceTelemetry>),
            };
          }

          await connectGeminiLive();
          return;
        }

        if (msg.type === 'audio' && typeof msg.data === 'string') {
          if (geminiSession) {
            geminiSession.sendRealtimeInput({
              audio: {
                data: msg.data,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          } else if (sessionPromise) {
            const active = await sessionPromise;
            active.sendRealtimeInput({
              audio: {
                data: msg.data,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          }
          return;
        }

        if (msg.type === 'manual_interrupt') {
          abortRectifiedTts();
          return;
        }

        if (msg.type === 'update_context') {
          if (typeof msg.languageMode === 'string') {
            clientState.languageMode = msg.languageMode as LanguageMode;
          }
          if (typeof msg.voiceStyle === 'string') {
            clientState.voiceStyle = msg.voiceStyle as VoiceStyle;
          }
          if (typeof msg.voiceName === 'string' && msg.voiceName.trim()) {
            clientState.voiceName = msg.voiceName.trim();
          }
          if (typeof msg.odiaRectifierEnabled === 'boolean') {
            clientState.odiaRectifierEnabled = msg.odiaRectifierEnabled;
            if (!clientState.odiaRectifierEnabled) {
              abortRectifiedTts();
            }
          }
          if (Array.isArray(msg.contacts)) {
            clientState.contacts = msg.contacts as ContactItem[];
          }
          if (typeof msg.contactsEnabled === 'boolean') {
            clientState.contactsEnabled = msg.contactsEnabled;
          }
          if (msg.telemetry && typeof msg.telemetry === 'object') {
            clientState.telemetry = {
              ...clientState.telemetry,
              ...(msg.telemetry as Partial<ClientDeviceTelemetry>),
            };
          }

          if (geminiSession && typeof geminiSession.sendContextUpdate === 'function') {
            try {
              geminiSession.sendContextUpdate({
                systemInstruction: buildAaiyraSystemInstruction(
                  clientState.languageMode,
                  clientState.voiceStyle
                ),
              });
            } catch (err) {
              console.error('[sendContextUpdate error]', err);
            }
          }
          return;
        }

        if (msg.type === 'prompt_greeting' && typeof msg.text === 'string' && geminiSession) {
          geminiSession.sendRealtimeInput({ text: msg.text });
        }
      } catch (err) {
        console.error('[WS message error]', err);
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      abortRectifiedTts();
      if (geminiSession) {
        try {
          geminiSession.close();
        } catch {
          // ignore close errors
        }
        geminiSession = null;
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Aaiyra AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Aaiyra AI server:', err);
  process.exit(1);
});
