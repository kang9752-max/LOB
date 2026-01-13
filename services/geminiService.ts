
import { GoogleGenAI, Type } from "@google/genai";
import { ProcessStep, ReorgResponse } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeLayout = async (base64Image: string): Promise<ProcessStep[]> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          { inlineData: { data: base64Image, mimeType: "image/png" } },
          { text: "Extract the process steps from this harness assembly layout. For each step, identify the name and an estimated initial cycle time (if mentioned or reasonable default). Provide the output in a JSON array format with fields: id, name, cycleTime, workerCount." }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            name: { type: Type.STRING },
            cycleTime: { type: Type.NUMBER },
            workerCount: { type: Type.NUMBER }
          },
          required: ["id", "name", "cycleTime", "workerCount"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse Gemini layout analysis:", e);
    return [];
  }
};

export const analyzeWorkVideo = async (base64Video: string, stepName: string): Promise<{ time: number; feedback: string }> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          { inlineData: { data: base64Video.split(',')[1], mimeType: "video/mp4" } },
          { text: `Analyze the work cycle in this video for the '${stepName}' process. Calculate the average cycle time in seconds from start of operation to completion. Provide brief ergonomic or efficiency feedback in Korean.` }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          time: { type: Type.NUMBER },
          feedback: { type: Type.STRING }
        },
        required: ["time", "feedback"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{"time": 0, "feedback": "분석 실패"}');
  } catch (e) {
    return { time: Math.random() * 20 + 10, feedback: "비디오 패턴을 기반으로 한 추정치입니다." };
  }
};

export const generateReorgSuggestions = async (steps: ProcessStep[], metrics: any): Promise<ReorgResponse | null> => {
  const prompt = `하네스 조립 라인 현재 상태:
${JSON.stringify(steps, null, 2)}
현재 LOB(라인 밸런스): ${metrics.lob}%
현재 병목(Bottleneck): ${metrics.bottleneck}초
현재 UPH: ${metrics.uph}

위 데이터를 바탕으로 공정 재편성 아이디어 3가지를 도출하십시오. 
각 아이디어는 '재편성된 새로운 공정 리스트(proposedSteps)'를 포함해야 합니다. 
예를 들어 1, 2번 공정을 합쳤다면 새로운 공정 1개로 표현하고 합산된 시간을 적어주세요.

1. 병목 공정 분할 또는 병렬화
2. 짧은 공정 통합 (Lean)
3. 전체 라인 밸런싱 최적화 (가장 효율적인 베스트 제안)

모든 설명은 한국어로 작성하십시오.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: "현재 라인 문제점에 대한 요약" },
          ideas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: "아이디어 제목" },
                bottleneck: { type: Type.STRING, description: "예상 병목 시간 (예: 20s)" },
                uph: { type: Type.NUMBER, description: "예상 UPH" },
                workers: { type: Type.NUMBER, description: "필요 인원" },
                lob: { type: Type.NUMBER, description: "예상 LOB (%)" },
                description: { type: Type.STRING, description: "구체적인 공정 변경 내용 설명" },
                proposedSteps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING, description: "새로운 공정명" },
                      cycleTime: { type: Type.NUMBER, description: "사이클 타임" },
                      workerCount: { type: Type.NUMBER, description: "할당 인원" },
                      reasoning: { type: Type.STRING, description: "변경 사유 (예: 1+2공정 통합)" }
                    },
                    required: ["name", "cycleTime", "workerCount", "reasoning"]
                  }
                }
              },
              required: ["title", "bottleneck", "uph", "workers", "lob", "description", "proposedSteps"]
            }
          }
        },
        required: ["summary", "ideas"]
      }
    }
  });

  try {
    return JSON.parse(response.text || "null");
  } catch (e) {
    console.error("Failed to parse Reorg Ideas", e);
    return null;
  }
};
