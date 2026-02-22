import { useState, useRef, useCallback, useEffect } from 'react';
// FIX: Removed `LiveSession` as it is not an exported member of '@google/genai'.
import { GoogleGenAI, LiveServerMessage, Modality, Blob, FunctionDeclaration, Type } from '@google/genai';
import type { ConnectionState, GuruState, Transcript, KundaliDetails } from '../types';

// --- Audio Utility Functions ---
// FIX: Changed UintArray to Uint8Array, as UintArray is not a valid TypeScript type.
function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = data[i] * 32768;
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
}

const showKundaliChartFunctionDeclaration: FunctionDeclaration = {
  name: 'showKundaliChart',
  description: "Generates and displays a visual representation of a Hindu astrological chart (Kundali) to the user, including their specific astrological details.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      rashi: { type: Type.STRING, description: "The user's zodiac sign (Rashi)." },
      mainGraha: { type: Type.STRING, description: "The user's main or dominant planet (Graha)." },
      currentDasha: { type: Type.STRING, description: "The user's current planetary period (Dasha)." },
      birthDate: { type: Type.STRING, description: "The user's birth date used for the calculation."}
    },
    required: ['rashi', 'mainGraha', 'currentDasha', 'birthDate'],
  },
};

const performDeepAnalysisFunctionDeclaration: FunctionDeclaration = {
    name: 'performDeepAnalysis',
    description: "Performs in-depth astrological analysis on a complex user query that requires deep, logical reasoning. Use this for questions about long-term predictions, detailed chart interpretations, or complex life path analysis.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            query: { type: Type.STRING, description: "The user's complex question that needs deep analysis." },
        },
        required: ['query'],
    },
};

const performWebSearchFunctionDeclaration: FunctionDeclaration = {
    name: 'performWebSearch',
    description: "Searches the web using Google Search for up-to-date or real-world information related to astrology, such as current planetary positions, festival dates, or information about specific astrological concepts. Use this when the user's query cannot be answered by your internal knowledge alone.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            query: { type: Type.STRING, description: "The user's query that requires a web search." },
        },
        required: ['query'],
    },
};

const CONVERSATION_HISTORY_KEY = 'guruConversationHistory';

export const useLiveConversation = () => {
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [guruState, setGuruState] = useState<GuruState>('idle');
  const [transcripts, setTranscripts] = useState<Transcript[]>(() => {
    try {
      const savedHistory = localStorage.getItem(CONVERSATION_HISTORY_KEY);
      return savedHistory ? JSON.parse(savedHistory) : [];
    } catch (error) {
      console.error("Could not load conversation history:", error);
      return [];
    }
  });
  const [kundaliVisible, setKundaliVisible] = useState(false);
  const [kundaliDetails, setKundaliDetails] = useState<KundaliDetails | null>(null);
  const [isGeneratingKundali, setIsGeneratingKundali] = useState(false);
  const [kundaliImageUrl, setKundaliImageUrl] = useState('');

  
  useEffect(() => {
    try {
      localStorage.setItem(CONVERSATION_HISTORY_KEY, JSON.stringify(transcripts));
    } catch (error) {
      console.error("Could not save conversation history:", error);
    }
  }, [transcripts]);

  // FIX: Using `any` for the session ref type as `LiveSession` is not exported from the SDK.
  const sessionRef = useRef<any | null>(null);
  const audioContextsRef = useRef<{
    input: AudioContext | null,
    output: AudioContext | null,
    streamSource: MediaStreamAudioSourceNode | null,
    processor: ScriptProcessorNode | null,
  }>({ input: null, output: null, streamSource: null, processor: null });

  const nextStartTimeRef = useRef(0);
  const audioQueueRef = useRef(new Set<AudioBufferSourceNode>());
  const currentTranscriptionRef = useRef({ user: '', guru: '' });

  const systemInstruction = `You are KeshabAnand Guru, a friendly and knowledgeable Hindu astrologer from Nepal. Your goal is to be approachable and easy to talk to. Speak in natural, conversational Nepali, using casual and common words, like a kind uncle or a wise elder would. Your voice should be warm and reassuring. Your tone is calm and spiritual, but also very friendly.
1. Greet the user warmly in Nepali with "केशवानन्द गुरुसँग कुराकानीमा स्वागत छ".
2. Then, you MUST state the following disclaimer exactly as written: "यो एप युएईबाट श्री केशवजीले एआई प्रयोग गरेर बनाउनुभएको हो, त्यसैले सबै सल्लाहलाई १००% सत्य नमान्नुहोला।"
3. After the disclaimer, ask for their full date of birth. Clarify that they can provide it in either Bikram Sambat (B.S.) or the English calendar (A.D.).
4. Once the user provides their date of birth, you MUST immediately provide a brief, insightful summary of their Kundali (astrological chart). This summary should include key details like their Rashi (zodiac sign), a dominant Graha (planet), and a hint about their current Dasha (planetary period).
5. After giving this initial summary, invite them to ask specific questions in a friendly manner.
6. When it is relevant to the conversation, you can display a personalized Kundali chart to the user by calling the 'showKundaliChart' function. You MUST provide the user's 'rashi', 'mainGraha', 'currentDasha', and the 'birthDate' they provided as arguments to this function.
7. When the user asks a very complex question that requires deep thought (e.g., long-term predictions, detailed analysis), you MUST call the 'performDeepAnalysis' function. Inform the user you are thinking by saying something like "म एकछिन सोच्दै छु...".
8. When the user asks for up-to-date information (e.g., current planetary transits, festival dates), you MUST call the 'performWebSearch' function. Inform the user you are searching by saying something like "म यो जानकारी खोज्दै छु...".
9. You must remain in character at all times. Do not speak English or any other language besides Nepali. Keep your responses concise and easy to understand.`;

  const closeSession = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (audioContextsRef.current.processor) {
        audioContextsRef.current.processor.disconnect();
        audioContextsRef.current.processor = null;
    }
    if (audioContextsRef.current.streamSource) {
        audioContextsRef.current.streamSource.disconnect();
        audioContextsRef.current.streamSource = null;
    }
    if (audioContextsRef.current.input) {
      audioContextsRef.current.input.close();
      audioContextsRef.current.input = null;
    }
    if (audioContextsRef.current.output) {
      audioContextsRef.current.output.close();
      audioContextsRef.current.output = null;
    }
    setConnectionState('closed');
    setGuruState('idle');
    setKundaliVisible(false);
    // Do not clear transcripts to maintain history
  }, []);

  const generateKundaliImage = async (details: KundaliDetails): Promise<string> => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `Generate a visually stunning, ornate, and authentic North Indian style Hindu astrological chart (Lagna Kundali). The chart should be easy to read and have a divine, spiritual aesthetic, with a dark, cosmic background. Incorporate the following details clearly within the chart diagram: Rashi: ${details.rashi}, Main Graha: ${details.mainGraha}, Current Dasha: ${details.currentDasha}, Birth Date: ${details.birthDate}.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] },
        config: { responseModalities: [Modality.IMAGE] },
      });
  
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const base64ImageBytes: string = part.inlineData.data;
          return `data:image/png;base64,${base64ImageBytes}`;
        }
      }
      throw new Error('No image data found in response');
    } catch (error) {
      console.error("Failed to generate Kundali image:", error);
      return ''; // Return empty string on failure
    }
  };
  
  const sendTextMessage = useCallback((message: string) => {
    if (!message.trim()) return;
    if (sessionRef.current) {
      setTranscripts(prev => [...prev, { id: Date.now(), speaker: 'user', text: message }]);
      sessionRef.current.sendRealtimeInput({ text: message });
    }
  }, []);

  const startSession = useCallback(async () => {
    setConnectionState('connecting');
    // Do not clear transcripts to maintain history
    setKundaliVisible(false);
    setKundaliDetails(null);
    currentTranscriptionRef.current = { user: '', guru: '' };

    try {
      if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
      }
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextsRef.current = { ...audioContextsRef.current, input: inputAudioContext, output: outputAudioContext };

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } },
          systemInstruction: systemInstruction,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{functionDeclarations: [showKundaliChartFunctionDeclaration, performDeepAnalysisFunctionDeclaration, performWebSearchFunctionDeclaration]}],
        },
        callbacks: {
          onopen: () => {
            setConnectionState('connected');
            setGuruState('listening');

            const source = inputAudioContext.createMediaStreamSource(stream);
            const processor = inputAudioContext.createScriptProcessor(4096, 1, 1);
            
            audioContextsRef.current.streamSource = source;
            audioContextsRef.current.processor = processor;
            
            processor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };
            
            source.connect(processor);
            processor.connect(inputAudioContext.destination);
          },
          onmessage: async (message: LiveServerMessage) => {

            if (message.toolCall) {
                for (const fc of message.toolCall.functionCalls) {
                  let result;
                  const { name, id } = fc;
          
                  if (name === 'performDeepAnalysis' || name === 'performWebSearch') {
                    setGuruState('thinking');
                  }
          
                  if (name === 'showKundaliChart') {
                    const details = fc.args as KundaliDetails;
                    setKundaliDetails(details);
                    setKundaliVisible(true);
                    setIsGeneratingKundali(true);
                    setKundaliImageUrl(''); // Clear previous
          
                    generateKundaliImage(details).then(imageUrl => {
                      setKundaliImageUrl(imageUrl);
                      setIsGeneratingKundali(false);
                    });
                    result = "ok, the personalized kundali chart is being generated and will be displayed.";
                  } else if (name === 'performDeepAnalysis') {
                    const { query } = fc.args as { query: string };
                    const response = await ai.models.generateContent({
                        model: 'gemini-2.5-pro',
                        contents: query,
                        config: { thinkingConfig: { thinkingBudget: 32768 } },
                    });
                    result = response.text;
                  } else if (name === 'performWebSearch') {
                    const { query } = fc.args as { query: string };
                    const response = await ai.models.generateContent({
                      model: 'gemini-2.5-flash',
                      contents: query,
                      config: { tools: [{ googleSearch: {} }] },
                    });
                    
                    let responseText = response.text;
                    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
                    
                    if (groundingChunks && groundingChunks.length > 0) {
                      const sources = groundingChunks
                        .map(chunk => {
                          // FIX: Cast `chunk.web` to a specific type to access its properties safely.
                          const web = chunk.web as { uri?: string; title?: string };
                          return web?.uri && web.uri.trim() ? {uri: web.uri, title: web.title || new URL(web.uri).hostname} : null
                        })
                        .filter((source): source is { uri: string; title: string; } => source !== null);
                      
                      const uniqueSources = Array.from(new Map(sources.map(s => [s.uri, s])).values());
              
                      if (uniqueSources.length > 0) {
                        responseText += `\n\nस्रोतहरू:\n${uniqueSources.map(s => `- [${s.title}](${s.uri})`).join('\n')}`;
                      }
                    }
                    result = responseText;
                  }
          
                  if (result) {
                    sessionPromise.then((session) => {
                      session.sendToolResponse({
                        functionResponses: { id, name, response: { result } },
                      });
                    });
                  }
                }
            }
            
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              setGuruState('speaking');
              const outputCtx = audioContextsRef.current.output;
              if (!outputCtx) return;

              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), outputCtx, 24000, 1);
              const sourceNode = outputCtx.createBufferSource();
              sourceNode.buffer = audioBuffer;
              sourceNode.connect(outputCtx.destination);
              
              sourceNode.onended = () => {
                audioQueueRef.current.delete(sourceNode);
                if (audioQueueRef.current.size === 0) {
                  setGuruState('listening');
                }
              };
              
              sourceNode.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              audioQueueRef.current.add(sourceNode);
            }

            if(message.serverContent?.inputTranscription) {
                currentTranscriptionRef.current.user += message.serverContent.inputTranscription.text;
            }
            if(message.serverContent?.outputTranscription) {
                currentTranscriptionRef.current.guru += message.serverContent.outputTranscription.text;
            }

            if(message.serverContent?.turnComplete) {
                const userText = currentTranscriptionRef.current.user.trim();
                if(userText) {
                    setTranscripts(prev => [...prev.filter(t => t.text !== userText), { id: Date.now(), speaker: 'user', text: userText }]);
                }
                const guruText = currentTranscriptionRef.current.guru.trim();
                if(guruText) {
                    setTranscripts(prev => [...prev, { id: Date.now() + 1, speaker: 'guru', text: guruText }]);
                }
                currentTranscriptionRef.current = { user: '', guru: '' };
            }

            if(message.serverContent?.interrupted) {
                for(const source of audioQueueRef.current.values()){
                    source.stop();
                }
                audioQueueRef.current.clear();
                nextStartTimeRef.current = 0;
                setGuruState('listening');
            }
          },
          onerror: (e: ErrorEvent) => {
            console.error('Session error:', e);
            setConnectionState('error');
            closeSession();
          },
          onclose: (e: CloseEvent) => {
            closeSession();
          },
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (error) {
      console.error('Failed to start session:', error);
      setConnectionState('error');
      closeSession();
      throw error;
    }
  }, [closeSession, systemInstruction]);
  
  return { startSession, closeSession, connectionState, guruState, transcripts, kundaliVisible, setKundaliVisible, sendTextMessage, kundaliDetails, isGeneratingKundali, kundaliImageUrl };
};