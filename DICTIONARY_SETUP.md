# 📖 Dictionary Feature Setup Guide

## Overview

The Dictionary feature integrates Cambridge Dictionary lookup with AI-powered translation using Google Gemini. This allows you to:

- 🔍 Search words in Cambridge Dictionary
- 📝 Get IPA pronunciation (UK/US)
- 🔊 Listen to audio pronunciation
- 🤖 AI-powered contextual translation (Vietnamese)
- ➕ Add words directly to your flashcard sets

## Setup Instructions

### 1. Environment Configuration (Optional)

The Dictionary feature will work without any configuration, but for enhanced AI translation, you can add a Gemini API key:

1. Create a `.env` file in the `vocabulary-flashcard-app` directory (same level as `package.json`)
2. Add your Gemini API key:

```env
GEMINI_API_KEY=your_api_key_here
```

### 2. Get Gemini API Key (Free)

1. Visit: https://makersuite.google.com/app/apikey
2. Sign in with your Google account
3. Click "Create API Key"
4. Copy the generated key
5. Paste it into your `.env` file

**Note:** If you don't configure the API key, the app will automatically fall back to Google Translate for basic translation.

## Features

### Cambridge Dictionary Lookup
- Fetches definitions, examples, and pronunciations from Cambridge Dictionary
- Supports both UK and US pronunciation with audio
- Shows part of speech and multiple definitions

### AI Translation with Context
- Uses Google Gemini 2.0 Flash for intelligent translation
- Provides context-aware Vietnamese meanings
- Generates relevant example sentences
- Understands nuances and idiomatic expressions

### Add to Flashcard
- Directly save looked-up words to your flashcard sets
- Choose which folder and set to save to
- Automatically formats front/back cards with definition and example

## Usage

1. Click the **"📖 Dictionary"** button on the home page
2. Enter an English word in the search box
3. View the Cambridge Dictionary results with:
   - Phonetic transcription (IPA)
   - Audio pronunciation (click 🔊 to listen)
   - Multiple definitions and examples
4. (Optional) Enter context and click **"✨ AI Translate"** for better translation
5. Click **"➕ Add to Flashcard"** to save the word
6. Select your target folder and set
7. The word is now in your flashcard collection!

## Troubleshooting

### "Word not found" Error
- Check spelling
- Try the base form of the word (e.g., "run" instead of "running")
- Some proper nouns may not be in Cambridge Dictionary

### AI Translation Not Working
- Check if `GEMINI_API_KEY` is correctly set in `.env`
- Verify the API key is valid
- The app will fall back to Google Translate automatically

### Audio Not Playing
- Ensure internet connection is stable
- Cambridge Dictionary audio URLs may occasionally be unavailable
- Try refreshing the search

## Technical Details

### Backend (Electron IPC)
- **`dictionary:search`**: Scrapes Cambridge Dictionary using `axios` + `cheerio`
- **`ai:translate`**: Calls Google Gemini API for contextual translation
- CORS is handled by Electron's main process

### Frontend (React)
- `DictionaryPage.tsx`: Main UI component with glassmorphism design
- HTML5 Audio API for pronunciation playback
- Integrated with existing `AppContext` for seamless flashcard addition

## Dependencies

```json
{
  "axios": "^1.x.x",
  "cheerio": "^1.x.x",
  "@google/generative-ai": "^0.x.x"
}
```

All dependencies are automatically installed during setup.

---

**Note:** This feature respects Cambridge Dictionary's terms of service and is intended for personal educational use only.

