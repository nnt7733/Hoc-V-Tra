import React, { useState, useRef } from 'react';
import './DictionaryPage.css';
import { useAppContext } from '../context/AppContext';
import { Folder, VocabularySet } from '../types';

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

const DictionaryPage: React.FC = () => {
  const [searchWord, setSearchWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DictionaryResult | null>(null);
  const [error, setError] = useState('');
  const [aiContext, setAIContext] = useState('');
  const [aiTranslation, setAITranslation] = useState<AITranslationResult | null>(null);
  const [aiLoading, setAILoading] = useState(false);
  const [showAddToFlashcard, setShowAddToFlashcard] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { state, dispatch } = useAppContext();
  const folders: Folder[] = state.folders;
  const sets: VocabularySet[] = state.vocabularySets;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!searchWord.trim()) return;
    
    setLoading(true);
    setError('');
    setResult(null);
    setAITranslation(null);
    setAIContext('');
    
    try {
      const response = await window.electronAPI.searchDictionary(searchWord.trim());
      
      if (response.success && response.data) {
        setResult(response.data);
      } else {
        setError(response.error || 'Word not found');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const playAudio = (audioUrl: string) => {
    if (!audioUrl) return;
    
    if (audioRef.current) {
      audioRef.current.pause();
    }
    
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    
    audio.play().catch(err => {
      console.error('Audio playback failed:', err);
    });
  };

  const handleAITranslate = async () => {
    if (!result) return;
    
    setAILoading(true);
    
    try {
      const response = await window.electronAPI.translateWithAI(
        result.word,
        result.definitions,
        aiContext
      );
      
      if (response.success && response.data) {
        setAITranslation(response.data);
      }
    } catch (err) {
      console.error('AI translation error:', err);
    } finally {
      setAILoading(false);
    }
  };

  const handleAddToFlashcard = () => {
    setShowAddToFlashcard(true);
  };

  const saveToFlashcard = (folderId: string, setId: string) => {
    if (!result) return;
    
    // Tạo flashcard từ dữ liệu dictionary
    const term = result.word;
    const definition = aiTranslation 
      ? `${aiTranslation.vi_meaning}\n\nExample: ${aiTranslation.example_en}`
      : `${result.word_meaning_vi}\n\n${result.definitions[0]?.definition || ''}`;
    
    dispatch({
      type: 'IMPORT_FLASHCARDS',
      payload: {
        cards: [{ term, definition }],
        setId: setId
      }
    });
    
    setShowAddToFlashcard(false);
    alert('✅ Added to flashcard successfully!');
  };

  return (
    <div className="dictionary-page">
      <div className="dictionary-header">
        <h1 className="dictionary-title">📖 Cambridge Dictionary</h1>
        <p className="dictionary-subtitle">AI-Enhanced English-Vietnamese Dictionary</p>
      </div>

      <div className="search-container">
        <form onSubmit={handleSearch} className="search-form">
          <input
            type="text"
            value={searchWord}
            onChange={(e) => setSearchWord(e.target.value)}
            placeholder="Search for a word..."
            className="search-input"
            autoFocus
          />
          <button type="submit" className="search-button" disabled={loading}>
            {loading ? '⏳' : '🔍'}
          </button>
        </form>
      </div>

      {error && (
        <div className="error-message">
          <span>❌</span>
          <p>{error}</p>
        </div>
      )}

      {result && (
        <div className="result-container">
          <div className="word-header">
            <div className="word-title-section">
              <h2 className="word-title">{result.word.toUpperCase()}</h2>
              {result.word_meaning_vi && (
                <span className="word-meaning-vi">• {result.word_meaning_vi}</span>
              )}
            </div>
            
            <button 
              className="add-flashcard-button"
              onClick={handleAddToFlashcard}
              title="Add to Flashcard"
            >
              ➕ Add to Flashcard
            </button>
          </div>

          <div className="phonetics-section">
            {result.phonetic_uk && (
              <div className="phonetic-item">
                <span className="phonetic-label">UK</span>
                <button
                  className="audio-button"
                  onClick={() => playAudio(result.audio_uk)}
                  disabled={!result.audio_uk}
                >
                  🔊
                </button>
                <span className="phonetic-ipa">/{result.phonetic_uk}/</span>
              </div>
            )}
            
            {result.phonetic_us && (
              <div className="phonetic-item">
                <span className="phonetic-label">US</span>
                <button
                  className="audio-button"
                  onClick={() => playAudio(result.audio_us)}
                  disabled={!result.audio_us}
                >
                  🔊
                </button>
                <span className="phonetic-ipa">/{result.phonetic_us}/</span>
              </div>
            )}
          </div>

          <div className="ai-section">
            <h3 className="section-title">🤖 AI Translation with Context</h3>
            <div className="ai-input-group">
              <input
                type="text"
                value={aiContext}
                onChange={(e) => setAIContext(e.target.value)}
                placeholder="Enter context (optional)..."
                className="ai-context-input"
              />
              <button
                className="ai-translate-button"
                onClick={handleAITranslate}
                disabled={aiLoading}
              >
                {aiLoading ? '⏳ Translating...' : '✨ AI Translate'}
              </button>
            </div>
            
            {aiTranslation && (
              <div className="ai-result">
                <div className="ai-meaning">
                  <strong>Vietnamese:</strong> {aiTranslation.vi_meaning}
                </div>
                <div className="ai-example">
                  <strong>Example:</strong> {aiTranslation.example_en}
                </div>
              </div>
            )}
          </div>

          <div className="definitions-section">
            <h3 className="section-title">📚 Definitions</h3>
            {result.definitions.map((def, idx) => (
              <div key={idx} className="definition-item">
                {def.pos && <span className="pos-tag">{def.pos}</span>}
                <p className="definition-text">{def.definition}</p>
                {def.examples.length > 0 && (
                  <div className="examples">
                    {def.examples.map((ex, exIdx) => (
                      <p key={exIdx} className="example-text">
                        <span className="example-icon">💬</span> {ex}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddToFlashcard && result && (
        <div className="modal-overlay" onClick={() => setShowAddToFlashcard(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add to Flashcard</h3>
              <button 
                className="modal-close"
                onClick={() => setShowAddToFlashcard(false)}
              >
                ✕
              </button>
            </div>
            
            <div className="modal-body">
              <div className="flashcard-preview">
                <div className="preview-section">
                  <label>Front:</label>
                  <div className="preview-card">{result.word}</div>
                </div>
                <div className="preview-section">
                  <label>Back:</label>
                  <div className="preview-card">
                    {aiTranslation 
                      ? `${aiTranslation.vi_meaning}\n\nExample: ${aiTranslation.example_en}`
                      : `${result.word_meaning_vi}\n\n${result.definitions[0]?.definition || ''}`
                    }
                  </div>
                </div>
              </div>

              <div className="select-set-section">
                <label>Select Folder & Set:</label>
                {folders.map(folder => (
                  <div key={folder.id} className="folder-group">
                    <div className="folder-name">{folder.name}</div>
                    {sets
                      .filter(set => set.folderId === folder.id)
                      .map(set => (
                        <button
                          key={set.id}
                          className="set-option"
                          onClick={() => saveToFlashcard(folder.id, set.id)}
                        >
                          ➕ {set.name}
                        </button>
                      ))
                    }
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DictionaryPage;

