import React, { useState, useRef, useEffect } from 'react';
import './DictionaryPage.css';
import { useAppContext } from '../context/AppContext';
import { Folder, VocabularySet, Flashcard } from '../types';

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

interface DictionaryPageProps {
  initialQuery?: string;
  useAI?: boolean;
  isTextMode?: boolean;
  aiContext?: string;
  onAITranslate?: () => void;
}

const DictionaryPage: React.FC<DictionaryPageProps> = ({ 
  initialQuery, 
  useAI: propUseAI = true, 
  isTextMode: propIsTextMode = false,
  aiContext: propAIContext = '',
  onAITranslate: propOnAITranslate
}) => {
  const [searchWord, setSearchWord] = useState(initialQuery || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DictionaryResult | null>(null);
  const [error, setError] = useState('');
  const [aiContext, setAIContext] = useState(propAIContext);
  const [aiTranslation, setAITranslation] = useState<AITranslationResult | null>(null);
  const [aiLoading, setAILoading] = useState(false);
  const [showAddToFlashcard, setShowAddToFlashcard] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [commonWords, setCommonWords] = useState<string[]>([]);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasAutoFetchedRef = useRef(false);
  const { state, dispatch } = useAppContext();
  const folders: Folder[] = state.folders;
  const sets: VocabularySet[] = state.vocabularySets;
  const flashcards: Flashcard[] = state.flashcards;

  // Save search to history
  const saveToHistory = React.useCallback((word: string) => {
    const wordLower = word.toLowerCase().trim();
    if (wordLower.length < 2) return;
    
    setSearchHistory(prev => {
      const updated = [wordLower, ...prev.filter(w => w !== wordLower)].slice(0, 50);
      localStorage.setItem('dictionary_search_history', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const handleSearch = React.useCallback(async (e?: React.FormEvent, wordOverride?: string) => {
    if (e) {
      e.preventDefault();
    }
    
    const wordToSearch = (wordOverride || searchWord).trim();
    if (!wordToSearch) {
      console.log('[DictionaryPage] Empty search query, skipping');
      return;
    }
    
    console.log('[DictionaryPage] Starting search for:', wordToSearch);
    
    // Check if electronAPI is available
    if (!window.electronAPI) {
      console.error('[DictionaryPage] window.electronAPI is not available!');
      setError('Electron API không khả dụng. Vui lòng khởi động lại ứng dụng.');
      return;
    }
    
    if (!window.electronAPI.searchDictionary) {
      console.error('[DictionaryPage] window.electronAPI.searchDictionary is not available!');
      setError('Tính năng tìm kiếm không khả dụng. Vui lòng kiểm tra cấu hình.');
      return;
    }
    
    setShowSuggestions(false);
    setLoading(true);
    setError('');
    setResult(null);
    setAITranslation(null);
    setAIContext('');
    
    // Save to history
    saveToHistory(wordToSearch);
    
    try {
      console.log('[DictionaryPage] Calling window.electronAPI.searchDictionary...');
      const response = await window.electronAPI.searchDictionary(wordToSearch);
      console.log('[DictionaryPage] Search response:', response);
      
      if (response && response.success && response.data) {
        console.log('[DictionaryPage] Search successful, setting result');
        setResult(response.data);
      } else {
        const errorMsg = response?.error || 'Word not found';
        console.error('[DictionaryPage] Search failed:', errorMsg);
        setError(errorMsg);
      }
    } catch (err: any) {
      console.error('[DictionaryPage] Search error:', err);
      const errorMsg = err?.message || err?.toString() || 'An error occurred';
      setError(`Lỗi khi tìm kiếm: ${errorMsg}`);
    } finally {
      setLoading(false);
      console.log('[DictionaryPage] Search completed');
    }
  }, [searchWord, saveToHistory]);

  const playAudio = async (audioUrl: string | null | undefined) => {
    // Consistent check: empty string, null, or undefined
    if (!audioUrl || audioUrl.trim() === '') {
      console.warn('[Audio] No audio URL provided');
      return;
    }
    
    try {
      // Stop any currently playing audio
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      
      // Create new audio element
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      
      // Set up error handling
      audio.onerror = (e) => {
        console.error('[Audio] Playback error:', e);
        alert('Không thể phát audio. Vui lòng kiểm tra kết nối mạng.');
      };
      
      audio.onloadstart = () => {
        console.log('[Audio] Loading:', audioUrl);
      };
      
      audio.oncanplay = () => {
        console.log('[Audio] Ready to play');
      };
      
      // Play audio
      await audio.play();
      console.log('[Audio] Playing:', audioUrl);
      
    } catch (err: any) {
      console.error('[Audio] Failed to play:', err);
      // Check if it's a CORS or network error
      if (err.name === 'NotAllowedError') {
        alert('Trình duyệt đã chặn phát audio. Vui lòng cho phép autoplay.');
      } else if (err.name === 'NotSupportedError') {
        alert('Định dạng audio không được hỗ trợ.');
      } else {
        alert('Không thể phát audio. Vui lòng thử lại.');
      }
    }
  };

  const handleAITranslate = React.useCallback(async () => {
    if (!result || !propUseAI) return;
    
    setAILoading(true);
    
    try {
      const contextToUse = propAIContext || aiContext;
      const response = await window.electronAPI.translateWithAI(
        result.word,
        result.definitions,
        contextToUse
      );
      
      if (response.success && response.data) {
        setAITranslation(response.data);
      }
    } catch (err) {
      console.error('AI translation error:', err);
    } finally {
      setAILoading(false);
    }
  }, [result, propUseAI, propAIContext, aiContext]);

  const [selectedDefinition, setSelectedDefinition] = useState<{def: DictionaryDefinition, idx: number} | null>(null);

  // Load common words on mount
  useEffect(() => {
    fetch('/common_words.txt')
      .then(res => res.text())
      .then(text => {
        const words = text.split('\n')
          .map(line => line.trim().toLowerCase())
          .filter(word => word.length > 0)
          .sort();
        setCommonWords(words);
        console.log(`[Autocomplete] Loaded ${words.length} common words`);
      })
      .catch(err => {
        console.warn('[Autocomplete] Failed to load common_words.txt:', err);
        setCommonWords([]);
      });
  }, []);

  // Load search history from localStorage
  useEffect(() => {
    const history = localStorage.getItem('dictionary_search_history');
    if (history) {
      try {
        const parsed = JSON.parse(history) as string[];
        setSearchHistory(parsed);
      } catch (e) {
        console.warn('[Autocomplete] Failed to parse search history');
      }
    }
  }, []);

  // Auto-fetch when initialQuery is provided (Instant Lookup)
  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      const trimmedQuery = initialQuery.trim();
      
      // Only auto-search if the query is different from current searchWord
      if (trimmedQuery !== searchWord.trim()) {
        console.log('[DictionaryPage] Auto-fetching for initialQuery:', trimmedQuery);
        setSearchWord(trimmedQuery);
        
        // Auto-search immediately with the new query
        const timer = setTimeout(() => {
          handleSearch(undefined, trimmedQuery);
        }, 200);
        
        return () => clearTimeout(timer);
      }
    } else if (!initialQuery && searchWord) {
      // Clear search when initialQuery is cleared
      console.log('[DictionaryPage] Clearing search');
      setSearchWord('');
      setResult(null);
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery, searchWord]); // Only depend on initialQuery and searchWord, handleSearch is stable via useCallback

  // Keep focus on input after mount
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Sync aiContext from props
  useEffect(() => {
    setAIContext(propAIContext);
  }, [propAIContext]);

  // Auto-translate with AI if useAI is enabled and result is available
  useEffect(() => {
    if (result && propUseAI && !aiTranslation && !aiLoading && propAIContext) {
      // Auto-translate when context is provided
      const timer = setTimeout(() => {
        handleAITranslate();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [result, propUseAI, aiTranslation, aiLoading, propAIContext, handleAITranslate]);

  // Handle external AI translate trigger
  useEffect(() => {
    if (propOnAITranslate && result && propUseAI && !aiLoading) {
      handleAITranslate();
    }
  }, [propOnAITranslate, result, propUseAI, aiLoading, handleAITranslate]);

  // Get suggestions (matching Python logic)
  const getSuggestions = (text: string): string[] => {
    if (text.length < 2) return [];
    
    const textLower = text.toLowerCase();
    const suggestions: string[] = [];
    
    // 1. From flashcards (vocabulary) - highest priority
    flashcards.forEach(card => {
      const term = card.term.toLowerCase();
      if (term.startsWith(textLower) && !suggestions.includes(term)) {
        suggestions.push(term);
      }
    });
    
    // 2. From search history
    searchHistory.forEach(word => {
      if (word.startsWith(textLower) && !suggestions.includes(word)) {
        suggestions.push(word);
      }
    });
    
    // 3. From common words (binary search for speed)
    if (commonWords.length > 0) {
      // Binary search to find starting position
      let left = 0;
      let right = commonWords.length;
      while (left < right) {
        const mid = Math.floor((left + right) / 2);
        if (commonWords[mid] < textLower) {
          left = mid + 1;
        } else {
          right = mid;
        }
      }
      
      // Get up to 50 words to check
      for (let i = left; i < Math.min(left + 50, commonWords.length); i++) {
        const word = commonWords[i];
        if (word.startsWith(textLower)) {
          if (!suggestions.includes(word)) {
            suggestions.push(word);
          }
        } else {
          break; // No more matches
        }
      }
    }
    
    // Limit to 10, sort alphabetically
    return Array.from(new Set(suggestions)).sort().slice(0, 10);
  };

  // Handle input change with suggestions
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchWord(value);
    
    if (value.length >= 2) {
      const suggs = getSuggestions(value);
      setSuggestions(suggs);
      setShowSuggestions(suggs.length > 0);
      setSelectedSuggestionIndex(-1);
    } else {
      setShowSuggestions(false);
      setSuggestions([]);
    }
  };

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === 'Enter') {
        handleSearch(e);
      }
      return;
    }
    
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => 
        prev < suggestions.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => prev > 0 ? prev - 1 : -1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedSuggestionIndex >= 0 && selectedSuggestionIndex < suggestions.length) {
        const selected = suggestions[selectedSuggestionIndex];
        setSearchWord(selected);
        setShowSuggestions(false);
        // Auto search
        setTimeout(() => {
          handleSearch(e);
        }, 100);
      } else {
        handleSearch(e);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  // Handle suggestion click
  const handleSuggestionClick = (suggestion: string) => {
    setSearchWord(suggestion);
    setShowSuggestions(false);
    // Auto search
    setTimeout(() => {
      const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
      handleSearch(fakeEvent);
    }, 100);
  };

  const handleAddToFlashcard = () => {
    setSelectedDefinition(null); // Use main result
    setShowAddToFlashcard(true);
  };

  const handleAddDefinitionToFlashcard = (def: DictionaryDefinition, idx: number) => {
    setSelectedDefinition({ def, idx });
    setShowAddToFlashcard(true);
  };

  const saveToFlashcard = (folderId: string, setId: string) => {
    if (!result) return;
    
    // Tạo flashcard từ dữ liệu dictionary
    let term = result.word;
    let definition = '';
    
    if (selectedDefinition) {
      // Use selected definition
      const def = selectedDefinition.def;
      term = result.word;
      definition = `${def.pos ? `[${def.pos}] ` : ''}${def.definition}`;
      if (def.examples.length > 0) {
        definition += `\n\nExample: ${def.examples[0]}`;
      }
      if (aiTranslation) {
        definition = `${aiTranslation.vi_meaning}\n\n${definition}`;
      } else if (result.word_meaning_vi) {
        definition = `${result.word_meaning_vi}\n\n${definition}`;
      }
    } else {
      // Use main result
      term = result.word;
      definition = aiTranslation 
        ? `${aiTranslation.vi_meaning}\n\nExample: ${aiTranslation.example_en}`
        : `${result.word_meaning_vi}\n\n${result.definitions[0]?.definition || ''}`;
    }
    
    dispatch({
      type: 'IMPORT_FLASHCARDS',
      payload: {
        cards: [{ term, definition }],
        setId: setId
      }
    });
    
    setShowAddToFlashcard(false);
    setSelectedDefinition(null);
    alert('✅ Added to flashcard successfully!');
  };

  return (
    <div className="dictionary-page">
      {!result && !loading && (
        <div className="dictionary-welcome">
          <h1 className="dictionary-title">📖 Cambridge Dictionary</h1>
          <p className="dictionary-subtitle">AI-Enhanced English-Vietnamese Dictionary</p>
          <p className="dictionary-hint">Nhập từ vào thanh tìm kiếm ở trên để bắt đầu</p>
        </div>
      )}

      {loading && (
        <div className="dictionary-loading">
          <div className="loading-spinner">⏳</div>
          <p>Đang tìm kiếm...</p>
        </div>
      )}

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
                  onClick={() => {
                    console.log('[UI] Playing UK audio:', result.audio_uk);
                    playAudio(result.audio_uk);
                  }}
                  disabled={!result.audio_uk || result.audio_uk.trim() === ''}
                  title={result.audio_uk && result.audio_uk.trim() ? `Play UK pronunciation: ${result.audio_uk}` : 'No audio available'}
                >
                  🔊
                </button>
                <span className="phonetic-ipa">/{result.phonetic_uk}/</span>
                {result.audio_uk && (
                  <span className="audio-status" style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginLeft: '8px' }}>
                    ✓
                  </span>
                )}
              </div>
            )}
            
            {result.phonetic_us && (
              <div className="phonetic-item">
                <span className="phonetic-label">US</span>
                <button
                  className="audio-button"
                  onClick={() => {
                    console.log('[UI] Playing US audio:', result.audio_us);
                    playAudio(result.audio_us);
                  }}
                  disabled={!result.audio_us || result.audio_us.trim() === ''}
                  title={result.audio_us && result.audio_us.trim() ? `Play US pronunciation: ${result.audio_us}` : 'No audio available'}
                >
                  🔊
                </button>
                <span className="phonetic-ipa">/{result.phonetic_us}/</span>
                {result.audio_us && (
                  <span className="audio-status" style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginLeft: '8px' }}>
                    ✓
                  </span>
                )}
              </div>
            )}
            
            {!result.audio_uk && !result.audio_us && (
              <div style={{ 
                padding: '1rem', 
                background: 'rgba(255, 193, 7, 0.1)', 
                borderRadius: '10px',
                color: 'var(--text-tertiary)',
                fontSize: '0.9rem',
                marginTop: '1rem'
              }}>
                ⚠️ Audio không khả dụng cho từ này
              </div>
            )}
          </div>

          {propUseAI && aiTranslation && (
            <div className="ai-section">
              <h3 className="section-title">🤖 AI Translation</h3>
              <div className="ai-result">
                <div className="ai-meaning">
                  <strong>Vietnamese:</strong> {aiTranslation.vi_meaning}
                </div>
                {aiTranslation.example_en && (
                  <div className="ai-example">
                    <strong>Example:</strong> {aiTranslation.example_en}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="definitions-section">
            <h3 className="section-title">📚 Definitions</h3>
            {result.definitions.map((def, idx) => (
              <div key={idx} className="definition-item">
                <div className="definition-header">
                  {def.pos && <span className="pos-tag">{def.pos}</span>}
                  <button
                    className="add-to-set-btn"
                    onClick={() => handleAddDefinitionToFlashcard(def, idx)}
                    title="Add this definition to Flashcard"
                  >
                    ➕ Add to Set
                  </button>
                </div>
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
                    {selectedDefinition ? (
                      `${selectedDefinition.def.pos ? `[${selectedDefinition.def.pos}] ` : ''}${selectedDefinition.def.definition}${selectedDefinition.def.examples.length > 0 ? `\n\nExample: ${selectedDefinition.def.examples[0]}` : ''}${aiTranslation ? `\n\nVietnamese: ${aiTranslation.vi_meaning}` : result.word_meaning_vi ? `\n\nVietnamese: ${result.word_meaning_vi}` : ''}`
                    ) : (
                      aiTranslation 
                        ? `${aiTranslation.vi_meaning}\n\nExample: ${aiTranslation.example_en}`
                        : `${result.word_meaning_vi}\n\n${result.definitions[0]?.definition || ''}`
                    )}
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

