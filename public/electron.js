const { app, BrowserWindow, ipcMain, Notification } = require('electron');
const path = require('path');
const Store = require('electron-store');
const schedule = require('node-schedule');
const axios = require('axios');
const cheerio = require('cheerio');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Check if running in development mode
const isDev = process.env.NODE_ENV === 'development' || process.env.ELECTRON_IS_DEV === '1';

let mainWindow;
const store = new Store({
  defaults: {
    openAtLogin: false,
    reminder: {
      enabled: false,
      hour: 8,
      minute: 0
    }
  }
});

let reminderJob = null;

// Gemini AI with API Key Rotation (matching Python implementation)
const GEMINI_API_KEYS = [
  'AIzaSyCz0JtTfcbSjhQ54wux1QPHvQGDGCjbzmw',  // Key 1
  'AIzaSyCaAHdPoLt4ZiJMv3Kv5b6-X9UWrkNCYDo',  // Key 2
  'AIzaSyCz7CazBX2o2-hfBag4pQuKYJXOqKTgrm8',  // Key 3
  'AIzaSyAe7C3CSmAb8j7NuqZSxXJpWO3DITUaqZA',  // Key 4
  'AIzaSyA-fqbIETEndKrMmaT83GEFvFNQ1STmOxQ',  // Key 5
];

// Also support environment variable (single key)
const envApiKey = process.env.GEMINI_API_KEY;
if (envApiKey && !GEMINI_API_KEYS.includes(envApiKey)) {
  GEMINI_API_KEYS.push(envApiKey);
}

let currentKeyIndex = 0;
let genAI = null;
let geminiModel = null;
let geminiEnabled = false;
// Mutex to prevent concurrent key switching
let keySwitchLock = false;
let keySwitchQueue = [];

// Initialize with a specific key index (thread-safe)
function initializeGeminiAIWithKey(keyIndex) {
  if (keyIndex >= GEMINI_API_KEYS.length) {
    console.log('[AI] All API keys exhausted');
    geminiEnabled = false;
    return false;
  }

  try {
    const apiKey = GEMINI_API_KEYS[keyIndex];
    genAI = new GoogleGenerativeAI(apiKey);
    geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
    geminiEnabled = true;
    console.log(`[AI] ✅ Gemini initialized with API key #${keyIndex + 1}/${GEMINI_API_KEYS.length}`);
    return true;
  } catch (error) {
    console.error(`[AI] ❌ Key #${keyIndex + 1} failed:`, error.message);
    return false;
  }
}

function initializeGeminiAI() {
  return initializeGeminiAIWithKey(currentKeyIndex);
}

// Thread-safe key switching: only one request can switch keys at a time
async function switchToNextApiKey() {
  // If lock is held, queue this request
  if (keySwitchLock) {
    return new Promise((resolve) => {
      keySwitchQueue.push(resolve);
    });
  }
  
  // Acquire lock
  keySwitchLock = true;
  
  try {
    const oldIndex = currentKeyIndex;
    const nextIndex = currentKeyIndex + 1;
    
    if (nextIndex >= GEMINI_API_KEYS.length) {
      console.log('[AI] ⚠️ All API keys exhausted');
      geminiEnabled = false;
      return false;
    }
    
    currentKeyIndex = nextIndex;
    console.log(`[AI] 🔄 Switching from key #${oldIndex + 1} to key #${currentKeyIndex + 1}`);
    const success = initializeGeminiAI();
    
    return success;
  } finally {
    // Release lock and process queue
    keySwitchLock = false;
    if (keySwitchQueue.length > 0) {
      const nextResolver = keySwitchQueue.shift();
      // Process next queued request
      switchToNextApiKey().then(nextResolver);
    }
  }
}

async function handleApiError(error) {
  const errorMsg = error.message || String(error);
  
  // Check for quota/rate limit errors
  if (errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('rate limit')) {
    console.log('[AI] ⚠️ Rate limit/quota exceeded, switching key...');
    return await switchToNextApiKey();
  }
  
  // Check for invalid API key
  if (errorMsg.includes('401') || errorMsg.includes('403') || errorMsg.includes('API_KEY_INVALID')) {
    console.log('[AI] ⚠️ Invalid API key, switching...');
    return await switchToNextApiKey();
  }
  
  return false; // Don't switch for other errors
}

// Cambridge Dictionary scraping functions (Porting from Python get_word_info)
async function scrapeCambridgeDictionary(word) {
  const url = `https://dictionary.cambridge.org/dictionary/english/${word.toLowerCase()}`;
  
  try {
    // Enhanced headers to avoid 403/429 errors (matching Python session headers)
    const response = await axios.get(url, {
      timeout: 10000,
      maxRedirects: 5,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Cache-Control': 'max-age=0'
      },
      validateStatus: function (status) {
        return status >= 200 && status < 400; // Accept redirects
      }
    });
    
    const $ = cheerio.load(response.data);
    
    // Check if word not found
    const pageText = $('body').text().toLowerCase();
    const notFoundIndicators = [
      'sorry, we couldn\'t find any results',
      'no results found',
      'we couldn\'t find any results'
    ];
    
    for (const indicator of notFoundIndicators) {
      if (pageText.includes(indicator)) {
        return null;
      }
    }
    
    // Get phonetics
    const phonetics = {
      uk: '',
      us: ''
    };
    
    const pronSection = $('.pos-header');
    const ukDiv = pronSection.find('.uk .ipa');
    if (ukDiv.length) {
      phonetics.uk = ukDiv.first().text().trim();
    }
    
    const usDiv = pronSection.find('.us .ipa');
    if (usDiv.length) {
      phonetics.us = usDiv.first().text().trim();
    }
    
    // Get audio URLs (Improved logic - matching Python exactly)
    const audioUrls = {
      uk: '',
      us: ''
    };
    
    // Method 1: Find all audio sources (matching Python logic exactly)
    // Python: soup.find('source', {'type': 'audio/mpeg', 'src': lambda x: x and 'uk' in x.lower()})
    $('source[type="audio/mpeg"]').each((i, elem) => {
      const src = $(elem).attr('src');
      if (src) {
        const srcLower = src.toLowerCase();
        // Check for UK audio
        if (srcLower.includes('uk') && !audioUrls.uk) {
          // Handle relative URLs
          if (src.startsWith('http')) {
            audioUrls.uk = src;
          } else if (src.startsWith('//')) {
            audioUrls.uk = 'https:' + src;
          } else {
            audioUrls.uk = 'https://dictionary.cambridge.org' + (src.startsWith('/') ? src : '/' + src);
          }
          console.log('[Dictionary] Found UK audio:', audioUrls.uk);
        }
        // Check for US audio
        if (srcLower.includes('us') && !audioUrls.us) {
          if (src.startsWith('http')) {
            audioUrls.us = src;
          } else if (src.startsWith('//')) {
            audioUrls.us = 'https:' + src;
          } else {
            audioUrls.us = 'https://dictionary.cambridge.org' + (src.startsWith('/') ? src : '/' + src);
          }
          console.log('[Dictionary] Found US audio:', audioUrls.us);
        }
      }
    });
    
    // Method 2: Try finding in UK/US specific sections
    if (!audioUrls.uk) {
      const ukSection = pronSection.find('.uk');
      if (ukSection.length) {
        const ukSource = ukSection.find('source[type="audio/mpeg"]').first();
        if (ukSource.length) {
          const src = ukSource.attr('src');
          if (src) {
            audioUrls.uk = src.startsWith('http') ? src : 'https://dictionary.cambridge.org' + (src.startsWith('/') ? src : '/' + src);
            console.log('[Dictionary] Found UK audio (method 2):', audioUrls.uk);
          }
        }
      }
    }
    
    if (!audioUrls.us) {
      const usSection = pronSection.find('.us');
      if (usSection.length) {
        const usSource = usSection.find('source[type="audio/mpeg"]').first();
        if (usSource.length) {
          const src = usSource.attr('src');
          if (src) {
            audioUrls.us = src.startsWith('http') ? src : 'https://dictionary.cambridge.org' + (src.startsWith('/') ? src : '/' + src);
            console.log('[Dictionary] Found US audio (method 2):', audioUrls.us);
          }
        }
      }
    }
    
    // Method 3: Try finding in audio elements
    if (!audioUrls.uk || !audioUrls.us) {
      $('audio').each((i, audioElem) => {
        const $audio = $(audioElem);
        const sources = $audio.find('source[type="audio/mpeg"]');
        sources.each((j, sourceElem) => {
          const src = $(sourceElem).attr('src');
          if (src) {
            const srcLower = src.toLowerCase();
            if (srcLower.includes('uk') && !audioUrls.uk) {
              audioUrls.uk = src.startsWith('http') ? src : 'https://dictionary.cambridge.org' + (src.startsWith('/') ? src : '/' + src);
              console.log('[Dictionary] Found UK audio (method 3):', audioUrls.uk);
            }
            if (srcLower.includes('us') && !audioUrls.us) {
              audioUrls.us = src.startsWith('http') ? src : 'https://dictionary.cambridge.org' + (src.startsWith('/') ? src : '/' + src);
              console.log('[Dictionary] Found US audio (method 3):', audioUrls.us);
            }
          }
        });
      });
    }
    
    // Debug: Log all audio sources found
    const allSources = $('source[type="audio/mpeg"]');
    console.log(`[Dictionary] Total audio sources found: ${allSources.length}`);
    allSources.each((i, elem) => {
      const src = $(elem).attr('src');
      console.log(`[Dictionary] Audio source ${i + 1}:`, src);
    });
    
    console.log('[Dictionary] Final audio URLs:', { uk: audioUrls.uk || 'NOT FOUND', us: audioUrls.us || 'NOT FOUND' });
    
    // Get definitions
    const definitions = [];
    const entryBody = $('.entry-body');
    
    if (entryBody.length === 0) {
      return null;
    }
    
    const posBodies = entryBody.find('.pos-body').slice(0, 3);
    
    posBodies.each((i, posBody) => {
      const $posBody = $(posBody);
      const posHeader = $posBody.prev('.pos-header');
      let pos = '';
      
      if (posHeader.length) {
        const posElem = posHeader.find('.pos');
        if (posElem.length) {
          pos = posElem.text().trim();
        }
      }
      
      const defBlocks = $posBody.find('.def-block').slice(0, 2);
      
      defBlocks.each((j, block) => {
        const $block = $(block);
        const defElem = $block.find('.def');
        
        if (defElem.length) {
          const definition = defElem.text().trim();
          const examples = [];
          
          $block.find('.eg').slice(0, 2).each((k, ex) => {
            examples.push($(ex).text().trim());
          });
          
          definitions.push({
            pos: pos,
            definition: definition,
            examples: examples
          });
          
          pos = ''; // Only show pos for first definition
        }
      });
    });
    
    if (definitions.length === 0) {
      return null;
    }
    
    return {
      word: word,
      phonetic_uk: phonetics.uk,
      phonetic_us: phonetics.us,
      audio_uk: audioUrls.uk,
      audio_us: audioUrls.us,
      definitions: definitions
    };
    
  } catch (error) {
    console.error('[Dictionary] Error scraping Cambridge:', error.message);
    return null;
  }
}

// Google Translate fallback (simple translation)
async function translateWithGoogle(text) {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(text)}`;
    const response = await axios.get(url, { timeout: 5000 });
    
    if (response.data && response.data[0] && response.data[0][0]) {
      return response.data[0][0][0];
    }
    return '';
  } catch (error) {
    console.error('[Translate] Google Translate error:', error.message);
    return '';
  }
}

// AI Translation with Gemini (with API key rotation)
async function translateWithAI(word, definitions, context = '') {
  if (!geminiEnabled || !geminiModel) {
    console.log('[AI] Gemini not available, using Google Translate fallback');
    const translation = await translateWithGoogle(word);
    return {
      vi_meaning: translation,
      example_en: definitions[0]?.examples[0] || `${word} is commonly used in English.`
    };
  }
  
  const maxRetries = GEMINI_API_KEYS.length;
  let retryCount = 0;
  
  while (retryCount < maxRetries) {
    // Check bounds before attempting
    if (currentKeyIndex >= GEMINI_API_KEYS.length) {
      console.log('[AI] ⚠️ All API keys exhausted, breaking retry loop');
      break;
    }
    
    try {
      const defsText = definitions.map(d => d.definition).join('; ');
      const prompt = `You are a bilingual English-Vietnamese lexicographer. Given an English headword, its brief glosses, and an optional user-provided context, produce: (1) a concise Vietnamese meaning of the headword that best fits the context (≤6 words), and (2) one short English example sentence that naturally uses the word. Output as JSON: {"vi_meaning": string, "example_en": string}.

Headword: ${word}
Glosses: ${defsText}
Context: ${context || '(none)'}`;

      console.log(`[AI] Calling Gemini for '${word}' with context: ${context ? context.substring(0, 50) : '(none)'} (key #${currentKeyIndex + 1})`);
      
      const result = await geminiModel.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();
      
      console.log(`[AI] Response: ${text.substring(0, 200)}`);
      
      // Parse JSON response - improved regex to match first complete JSON object
      let viMeaning = null;
      let exampleEn = null;
      
      // Try to find JSON object - match from first { to last } in a balanced way
      const jsonMatch = text.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/);
      if (jsonMatch && jsonMatch[0]) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          viMeaning = parsed.vi_meaning || parsed.viMeaning || null;
          exampleEn = parsed.example_en || parsed.exampleEn || null;
          console.log(`[AI] Parsed: vi=${viMeaning}, ex=${exampleEn}`);
        } catch (parseError) {
          console.error('[AI] JSON parse error:', parseError);
          // Try alternative: find JSON-like structure with quotes
          const altMatch = text.match(/"vi_meaning"\s*:\s*"([^"]+)"|"viMeaning"\s*:\s*"([^"]+)"/i);
          if (altMatch) {
            viMeaning = altMatch[1] || altMatch[2];
          }
          const altExampleMatch = text.match(/"example_en"\s*:\s*"([^"]+)"|"exampleEn"\s*:\s*"([^"]+)"/i);
          if (altExampleMatch) {
            exampleEn = altExampleMatch[1] || altExampleMatch[2];
          }
        }
      }
      
      // Fallback: extract from first line if JSON parsing failed
      if (!viMeaning && text) {
        const firstLine = text.split('\n')[0].trim();
        // Remove markdown code blocks if present
        viMeaning = firstLine.replace(/```json\s*|\s*```/g, '').substring(0, 60);
        console.log(`[AI] Fallback vi from first line: ${viMeaning}`);
      }
      
      // Ensure we have fallback values
      if (!exampleEn) {
        exampleEn = `${word.charAt(0).toUpperCase() + word.slice(1)} is used naturally in this context.`;
      }
      
      if (!viMeaning) {
        viMeaning = '';
      }
      
      return {
        vi_meaning: viMeaning.trim(),
        example_en: exampleEn.trim()
      };
      
    } catch (error) {
      retryCount++; // Always increment retry count to prevent infinite loop
      console.error(`[AI] Error (attempt ${retryCount}/${maxRetries}):`, error.message);
      
      // Check bounds before attempting to switch
      if (currentKeyIndex >= GEMINI_API_KEYS.length - 1) {
        console.log('[AI] ⚠️ No more keys to switch to, breaking');
        break;
      }
      
      // Try switching API key on error
      const switched = await handleApiError(error);
      if (switched) {
        console.log(`[AI] Retrying with new key (attempt ${retryCount}/${maxRetries})`);
        continue; // Retry with new key
      } else {
        // If can't switch or other error, break and use fallback
        console.log('[AI] Cannot switch key or non-API error, breaking retry loop');
        break;
      }
    }
  }
  
  // Fallback to Google Translate if all retries failed
  console.log('[AI] All retries failed, using Google Translate fallback');
  const translation = await translateWithGoogle(word);
  return {
    vi_meaning: translation,
    example_en: definitions[0]?.examples[0] || `${word} is commonly used in English.`
  };
}

function scheduleReminder() {
  if (reminderJob) {
    reminderJob.cancel();
    reminderJob = null;
  }

  const reminderSettings = store.get('reminder');

  if (reminderSettings?.enabled) {
    const { hour, minute } = reminderSettings;

    reminderJob = schedule.scheduleJob({ hour, minute, second: 0 }, () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();

        if (typeof Notification === 'function' && Notification.isSupported?.()) {
          new Notification({
            title: 'Đến giờ ôn bài!',
            body: 'Hãy mở ứng dụng để ôn tập từ vựng nhé.'
          }).show();
        }

        mainWindow.webContents.send('show-reminder');
      }
    });

    if (reminderJob) {
      console.log(
        `Đã đặt lịch nhắc nhở hàng ngày vào ${hour.toString().padStart(2, '0')}:${minute
          .toString()
          .padStart(2, '0')}.`
      );
    }
  } else {
    console.log('Tính năng nhắc nhở đang tắt.');
  }
}

function setupIPCHandlers() {
  ipcMain.handle('settings:get', () => ({
    openAtLogin: store.get('openAtLogin'),
    reminder: store.get('reminder')
  }));

  ipcMain.handle('settings:set-open-at-login', async (_event, enabled) => {
    const openAtLogin = Boolean(enabled);
    store.set('openAtLogin', openAtLogin);

    if (!isDev) {
      try {
        app.setLoginItemSettings({
          openAtLogin,
          path: app.getPath('exe')
        });
      } catch (error) {
        console.error('Không thể cài đặt mở khi khởi động:', error);
        return { success: false, error: error?.message || String(error) };
      }
    }

    return { success: true };
  });

  ipcMain.handle('settings:set-reminder', (_event, reminderSettings) => {
    const normalizeNumber = (value, fallback, min, max) => {
      const parsed = Number(value);
      const safeValue = Number.isFinite(parsed) ? parsed : fallback;
      return Math.min(max, Math.max(min, safeValue));
    };

    const sanitizedReminder = {
      enabled: Boolean(reminderSettings?.enabled),
      hour: normalizeNumber(reminderSettings?.hour, 8, 0, 23),
      minute: normalizeNumber(reminderSettings?.minute, 0, 0, 59)
    };

    store.set('reminder', sanitizedReminder);
    scheduleReminder();
    return { success: true };
  });

  // Dictionary: Search word in Cambridge Dictionary
  ipcMain.handle('dictionary:search', async (_event, word) => {
    try {
      console.log(`[Dictionary] Searching for: ${word}`);
      
      const result = await scrapeCambridgeDictionary(word);
      
      if (!result) {
        return {
          success: false,
          error: 'Word not found in Cambridge Dictionary'
        };
      }
      
      // Get basic Vietnamese translation
      const viTranslation = await translateWithGoogle(word);
      result.word_meaning_vi = viTranslation;
      
      return {
        success: true,
        data: result
      };
      
    } catch (error) {
      console.error('[Dictionary] Search error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  });

  // AI: Translate with context using Gemini
  // Text translation handler (for text mode)
  ipcMain.handle('translate:text', async (_event, { text, useAI: useAIFlag }) => {
    try {
      console.log(`[Translate] Translating text (useAI: ${useAIFlag}):`, text.substring(0, 50) + '...');
      
      let result = '';
      if (useAIFlag && geminiEnabled && geminiModel) {
        // Use AI for text translation
        try {
          const prompt = `Translate the following English text to Vietnamese. Provide a natural, fluent translation that preserves the meaning and tone:\n\n"${text}"\n\nTranslation:`;
          const aiResult = await geminiModel.generateContent(prompt);
          const response = await aiResult.response;
          result = response.text().trim();
          console.log('[Translate] AI translation successful');
        } catch (aiError) {
          console.warn('[Translate] AI translation failed, falling back to Google:', aiError.message);
          result = await translateWithGoogle(text);
        }
      } else {
        // Use Google Translate
        result = await translateWithGoogle(text);
        console.log('[Translate] Google translation successful');
      }
      
      return {
        success: true,
        data: result
      };
    } catch (error) {
      console.error('[Translate] Text translation error:', error);
      return {
        success: false,
        error: error.message || 'Translation failed'
      };
    }
  });

  ipcMain.handle('ai:translate', async (_event, { word, definitions, context }) => {
    try {
      console.log(`[AI] Translating '${word}' with context: ${context}`);
      
      const result = await translateWithAI(word, definitions, context);
      
      return {
        success: true,
        data: result
      };
      
    } catch (error) {
      console.error('[AI] Translation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  });

  // Fetch Quizlet set data
  ipcMain.handle('quizlet:fetch', async (_event, quizletUrl) => {
    try {
      const https = require('https');
      const { URL } = require('url');

      // Parse Quizlet URL
      const url = new URL(quizletUrl);
      
      if (!url.hostname.includes('quizlet.com')) {
        return { success: false, error: 'Invalid Quizlet URL' };
      }

      return new Promise((resolve) => {
        const options = {
          hostname: url.hostname,
          path: url.pathname + url.search,
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9'
          }
        };

        const req = https.request(options, (res) => {
          let data = '';

          res.on('data', (chunk) => {
            data += chunk;
          });

          res.on('end', () => {
            try {
              const terms = [];
              
              // Method 1: Extract from multiple JSON patterns
              const jsonPatterns = [
                /window\.Quizlet\["setPageData"\]\s*=\s*({.*?});/s,
                /window\.__INITIAL_STATE__\s*=\s*({.*?});/s,
                /"termIdToTermsMap":\s*({.*?}),/s,
                /"terms":\s*\[(.*?)\]/s
              ];

              for (const pattern of jsonPatterns) {
                const match = data.match(pattern);
                if (match) {
                  try {
                    const jsonStr = match[1];
                    const jsonData = JSON.parse(jsonStr);
                    
                    // Try different data structures
                    let termsList = jsonData?.studyModelsById?.termModels ||
                                   jsonData?.termIdToTermsMap ||
                                   jsonData?.terms;
                    
                    if (termsList && typeof termsList === 'object') {
                      for (const id in termsList) {
                        const item = termsList[id];
                        const term = item?.word || item?.term || item?.plainText || '';
                        const definition = item?.definition || item?._definition || '';
                        if (term && definition) {
                          terms.push({ 
                            term: term.toString().trim().replace(/[\n\r]+/g, ' '), 
                            definition: definition.toString().trim().replace(/[\n\r]+/g, ' ')
                          });
                        }
                      }
                    }
                    
                    if (terms.length > 0) break;
                  } catch (e) {
                    // Continue to next pattern
                  }
                }
              }

              // Method 2: HTML parsing with multiple patterns
              if (terms.length === 0) {
                const htmlPatterns = [
                  /<span[^>]*class="[^"]*TermText[^"]*"[^>]*>(.*?)<\/span>/gs,
                  /<div[^>]*class="[^"]*SetPageTerm-[^"]*"[^>]*>(.*?)<\/div>/gs,
                  /data-term="([^"]+)"[^>]*data-definition="([^"]+)"/g
                ];

                for (const pattern of htmlPatterns) {
                  const matches = [...data.matchAll(pattern)];
                  
                  if (pattern.source.includes('data-term')) {
                    // Direct attribute extraction
                    matches.forEach(match => {
                      const term = match[1]?.trim();
                      const definition = match[2]?.trim();
                      if (term && definition) {
                        terms.push({ term, definition });
                      }
                    });
                  } else {
                    // Pair-wise extraction
                    for (let i = 0; i < matches.length - 1; i += 2) {
                      const term = matches[i][1]?.replace(/<[^>]+>/g, '').trim();
                      const definition = matches[i + 1]?.[1]?.replace(/<[^>]+>/g, '').trim();
                      if (term && definition) {
                        terms.push({ term, definition });
                      }
                    }
                  }
                  
                  if (terms.length > 0) break;
                }
              }

              // Method 3: API endpoint fallback (if available)
              if (terms.length === 0) {
                const apiMatch = data.match(/"studyableItemId":"(\d+)"/);
                if (apiMatch) {
                  console.log('Found studyable ID:', apiMatch[1]);
                  // Could potentially call Quizlet API here
                }
              }

              if (terms.length === 0) {
                console.log('HTML preview:', data.substring(0, 1000));
                resolve({ 
                  success: false, 
                  error: 'Không tìm thấy từ vựng. Set có thể bị private hoặc Quizlet đã thay đổi cấu trúc. Thử Manual Import thay thế.' 
                });
              } else {
                console.log(`✅ Extracted ${terms.length} terms from Quizlet`);
                resolve({ 
                  success: true, 
                  terms,
                  count: terms.length 
                });
              }
            } catch (error) {
              console.error('Parse error:', error);
              resolve({ 
                success: false, 
                error: 'Lỗi khi parse dữ liệu: ' + error.message 
              });
            }
          });
        });

        req.on('error', (error) => {
          resolve({ 
            success: false, 
            error: 'Không thể kết nối tới Quizlet: ' + error.message 
          });
        });

        req.setTimeout(10000, () => {
          req.destroy();
          resolve({ 
            success: false, 
            error: 'Timeout - Quizlet không phản hồi' 
          });
        });

        req.end();
      });
    } catch (error) {
      return { 
        success: false, 
        error: 'Lỗi: ' + error.message 
      };
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      webSecurity: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'icon.png'),
    title: 'Vocabulary Flashcard App',
    backgroundColor: '#667eea'
  });

  // Load the app
  mainWindow.loadURL(
    isDev
      ? 'http://localhost:3000'
      : `file://${path.join(__dirname, '../build/index.html')}`
  );

  // Open DevTools in development
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Remove menu bar
  mainWindow.setMenuBarVisibility(false);
}

app.on('ready', () => {
  createWindow();
  setupIPCHandlers();
  scheduleReminder();
  initializeGeminiAI();
});

app.on('before-quit', () => {
  if (reminderJob) {
    reminderJob.cancel();
    reminderJob = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Handle certificate errors (for development)
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  if (isDev) {
    event.preventDefault();
    callback(true);
  } else {
    callback(false);
  }
});

