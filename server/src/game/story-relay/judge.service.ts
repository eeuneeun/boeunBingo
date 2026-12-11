import { Injectable } from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';

export interface JudgeResult {
  pass: boolean;
  score: number;
  reason: string;
}

@Injectable()
export class JudgeService {
  private ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  async evaluateEnding(
    storyHistory: string[],
    finalSentence: string,
    targetEnding: string,
  ): Promise<JudgeResult> {
    const prompt = `
당신은 재치 있는 파티 보드게임 심판입니다.
플레이어가 지금까지 이어진 이야기의 마지막 문장을 작성하며 자신의 비밀 결말 카드를 달성했다고 선언했습니다.

[지금까지의 이야기]
${storyHistory.map((s, i) => `${i + 1}. ${s}`).join('\n')}

[마지막 제출 문장]
${finalSentence}

[플레이어의 비밀 결말 목표]
"${targetEnding}"

판정 기준:
1. 마지막 문장이 앞의 이야기와 문맥상 자연스럽게(혹은 유머러스하게 납득 가능하게) 이어지는가?
2. 이야기가 비밀 결말 목표의 상황/의미를 실제로 달성했는가? (단순히 단어만 억지로 끼워 넣은 경우 탈락)
`;

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        temperature: 0.3,
        maxOutputTokens: 120,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            pass: { type: Type.BOOLEAN, description: '결말 달성 인정 여부' },
            score: {
              type: Type.INTEGER,
              description: '개연성 및 재미 점수 (1~10)',
            },
            reason: {
              type: Type.STRING,
              description: '심판의 짧은 한 줄 코멘트 (30자 이내)',
            },
          },
          required: ['pass', 'score', 'reason'],
        },
      },
    });

    return JSON.parse(
      response.text || '{"pass":false,"score":0,"reason":"판정 오류"}',
    );
  }
}
