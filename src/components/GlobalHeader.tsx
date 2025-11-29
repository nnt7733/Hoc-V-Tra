import React, { useRef, useEffect } from 'react';
import './GlobalHeader.css';

interface GlobalHeaderProps {
  mode: 'study' | 'dictionary';
  onModeToggle: (mode: 'study' | 'dictionary') => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSearchSubmit: (query: string) => void;
  useAI?: boolean;
  isTextMode?: boolean;
  onUseAIToggle?: (enabled: boolean) => void;
  onTextModeToggle?: (enabled: boolean) => void;
  aiContext?: string;
  onAIContextChange?: (context: string) => void;
  onAITranslate?: () => void;
  aiLoading?: boolean;
  textToTranslate?: string;
  onTextToTranslateChange?: (text: string) => void;
  onTextTranslate?: () => void;
  textTranslationResult?: string;
  textTranslating?: boolean;
}

const GlobalHeader: React.FC<GlobalHeaderProps> = ({
  mode,
  onModeToggle,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  useAI = false,
  isTextMode = false,
  onUseAIToggle,
  onTextModeToggle,
  aiContext = '',
  onAIContextChange,
  onAITranslate,
  aiLoading = false,
  textToTranslate = '',
  onTextToTranslateChange,
  onTextTranslate,
  textTranslationResult,
  textTranslating = false
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keep focus on input when in dictionary mode
  useEffect(() => {
    if (mode === 'dictionary' && searchInputRef.current) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [mode]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmedQuery = searchQuery.trim();
      if (trimmedQuery) {
        // Auto-switch to dictionary mode if searching
        if (mode === 'study') {
          onModeToggle('dictionary');
        }
        onSearchSubmit(trimmedQuery);
      }
    }
  };

  return (
    <div className="global-header">
      <div className="global-header-container">
        {/* Mode Toggle */}
        <div className="mode-toggle-container">
          <button
            className={`mode-toggle-btn ${mode === 'study' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log('[GlobalHeader] Study button clicked');
              onModeToggle('study');
            }}
            title="Study Mode"
            type="button"
          >
            🏠 Study
          </button>
          <button
            className={`mode-toggle-btn ${mode === 'dictionary' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log('[GlobalHeader] Dictionary button clicked');
              onModeToggle('dictionary');
            }}
            title="Dictionary Mode"
            type="button"
          >
            📖 Dictionary
          </button>
        </div>

        {/* Global Search Bar */}
        <div className="global-search-wrapper">
          <div className="global-search-icon">🔍</div>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              console.log('[GlobalHeader] Input change:', e.target.value);
              onSearchChange(e.target.value);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              console.log('[GlobalHeader] Input focused');
              // Auto-switch to dictionary mode when focusing search
              if (mode === 'study' && searchQuery.trim()) {
                onModeToggle('dictionary');
              }
            }}
            placeholder="Tra từ điển Anh-Việt / Anh-Anh..."
            className="global-search-input"
            autoComplete="off"
            spellCheck="false"
          />
        </div>

        {/* Search Options & Translation (only show in Dictionary mode) */}
        {mode === 'dictionary' && (
          <div className="search-options-container">
            <div className="search-options">
              <label className="search-option-toggle">
                <input
                  type="checkbox"
                  checked={isTextMode}
                  onChange={(e) => onTextModeToggle?.(e.target.checked)}
                />
                <span>Dịch văn bản</span>
              </label>
              {!isTextMode && (
                <label className="search-option-toggle">
                  <input
                    type="checkbox"
                    checked={useAI}
                    onChange={(e) => onUseAIToggle?.(e.target.checked)}
                  />
                  <span>Dùng AI (Gemini)</span>
                </label>
              )}
            </div>
            
            {/* Text Translation Mode */}
            {isTextMode && (
              <div className="text-translation-controls">
                <textarea
                  value={textToTranslate}
                  onChange={(e) => onTextToTranslateChange?.(e.target.value)}
                  placeholder="Nhập văn bản cần dịch (tiếng Anh)..."
                  className="text-translation-input"
                  rows={3}
                />
                <button
                  className="text-translate-btn-header"
                  onClick={onTextTranslate}
                  disabled={textTranslating || !textToTranslate.trim()}
                >
                  {textTranslating ? '⏳ Đang dịch...' : (useAI ? '✨ AI Dịch' : '🌐 Google Dịch')}
                </button>
                {textTranslationResult && (
                  <div className="text-translation-result">
                    <div className="translation-result-label">Kết quả dịch:</div>
                    <div className="translation-result-text">{textTranslationResult}</div>
                  </div>
                )}
              </div>
            )}
            
            {/* Word Translation Mode - AI Context */}
            {!isTextMode && useAI && (
              <div className="ai-translation-controls">
                <input
                  type="text"
                  value={aiContext}
                  onChange={(e) => onAIContextChange?.(e.target.value)}
                  placeholder="Ngữ cảnh (tùy chọn) cho bản dịch AI..."
                  className="ai-context-input-header"
                />
                <button
                  className="ai-translate-btn-header"
                  onClick={onAITranslate}
                  disabled={aiLoading || !searchQuery.trim()}
                >
                  {aiLoading ? '⏳' : '✨'} AI dịch theo ngữ cảnh
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default GlobalHeader;

