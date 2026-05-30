import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AIRequestType = 'explain' | 'summarize' | 'improve' | 'format';

export interface AIResponse {
  success: boolean;
  text: string;
  error?: string;
}

const SECURE_STORE_KEY = 'GEMINI_API_KEY';
const MODEL_PREF_KEY = 'GEMINI_MODEL';
const DEFAULT_MODEL = 'gemini-2.5-flash';

// Save Gemini API Key securely
export async function saveApiKey(key: string): Promise<void> {
  await SecureStore.setItemAsync(SECURE_STORE_KEY, key);
}

// Retrieve Gemini API Key
export async function getApiKey(): Promise<string | null> {
  return await SecureStore.getItemAsync(SECURE_STORE_KEY);
}

// Remove Gemini API Key
export async function deleteApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(SECURE_STORE_KEY);
}

// Save Selected AI Model
export async function saveSelectedModel(model: string): Promise<void> {
  await AsyncStorage.setItem(MODEL_PREF_KEY, model);
}

// Get Selected AI Model
export async function getSelectedModel(): Promise<string> {
  const model = await AsyncStorage.getItem(MODEL_PREF_KEY);
  return model || DEFAULT_MODEL;
}

// Generate code explanation / summary / suggestions
export async function generateCodeExplanation(
  code: string,
  language: string,
  requestType: AIRequestType
): Promise<AIResponse> {
  try {
    const apiKey = await getApiKey();
    if (!apiKey) {
      return {
        success: false,
        text: '',
        error: 'API Key not found. Please set your Gemini API Key in the Settings tab.',
      };
    }

    const model = await getSelectedModel();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    let instruction = '';
    switch (requestType) {
      case 'explain':
        instruction = 'Provide a clear, detailed step-by-step explanation of what this code does, its architecture, logic flow, and edge cases. Keep it geared towards developers.';
        break;
      case 'summarize':
        instruction = 'Provide a high-level summary (1-2 sentences) of what this code snippet does, including its primary function.';
        break;
      case 'improve':
        instruction = 'Analyze this code snippet for potential performance bottlenecks, code smell, security vulnerabilities, or bugs. Suggest concrete improvements or refactored alternatives.';
        break;
      case 'format':
        instruction = 'Format this code snippet beautifully according to standard conventions for the programming language. Clean up indentation, empty lines, and spacing. Return ONLY the raw formatted code and nothing else. Do not wrap it in markdown code fences or backticks (e.g. do not use ```), and do not add explanations or notes. Your entire response must be the raw code itself.';
        break;
      default:
        instruction = 'Analyze this code snippet and provide details.';
    }

    const promptText = `
You are an expert developer AI assistant.
Language: ${language}
Request: ${instruction}

Here is the code snippet:
\`\`\`${language}
${code}
\`\`\`

Provide your response in clean markdown format. Do not repeat the code unless showing a refactored version.
`;

    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: promptText,
            },
          ],
        },
      ],
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData?.error?.message || `HTTP error! status: ${response.status}`;
      return {
        success: false,
        text: '',
        error: errorMessage,
      };
    }

    const responseData = await response.json();
    const generatedText = responseData?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!generatedText) {
      return {
        success: false,
        text: '',
        error: 'Failed to generate text from Gemini API response structure.',
      };
    }

    return {
      success: true,
      text: generatedText,
    };
  } catch (error: any) {
    return {
      success: false,
      text: '',
      error: error.message || 'An network or unexpected error occurred.',
    };
  }
}
