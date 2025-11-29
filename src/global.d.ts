declare module '*.module.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '*.module.scss' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '*.module.sass' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

interface DictionaryDefinition {
  pos: string;
  definition: string;
  examples: string[];
}

interface DictionaryResult {
  word: string;
  phonetic_uk: string;
  phonetic_us: string;
  audio_uk: string;
  audio_us: string;
  word_meaning_vi: string;
  definitions: DictionaryDefinition[];
}

interface AITranslationResult {
  vi_meaning: string;
  example_en: string;
}

interface Window {
  electronAPI: {
    getSettings: () => Promise<any>;
    setOpenAtLogin: (enabled: boolean) => Promise<any>;
    setReminder: (settings: any) => Promise<any>;
    fetchQuizlet: (url: string) => Promise<any>;
    searchDictionary: (word: string) => Promise<{
      success: boolean;
      data?: DictionaryResult;
      error?: string;
    }>;
    translateWithAI: (
      word: string,
      definitions: DictionaryDefinition[],
      context: string
    ) => Promise<{
      success: boolean;
      data?: AITranslationResult;
      error?: string;
    }>;
    translateText: (
      text: string,
      useAI: boolean
    ) => Promise<{
      success: boolean;
      data?: string;
      error?: string;
    }>;
    getSuggestions: (text: string) => Promise<string[]>;
  };
}

