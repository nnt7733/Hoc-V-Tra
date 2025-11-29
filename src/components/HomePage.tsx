import React, { useMemo, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { getStudyStats } from '../utils/spacedRepetition';
import ActivityHeatmap from './ActivityHeatmap';

interface HomePageProps {
  onStartQuickStudy: () => void;
  onCreateNewSet: (name: string) => void;
  onCreateNewFolder: (name: string) => void;
  onViewFolders: () => void;
  onOpenSettings: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
}

const HomePage: React.FC<HomePageProps> = ({
  onStartQuickStudy,
  onOpenSettings,
  onViewFolders
}) => {
  const { state } = useAppContext();

  const activeFlashcards = useMemo(
    () => state.flashcards.filter(card => card.status !== 'learned'),
    [state.flashcards]
  );

  const stats = useMemo(() => getStudyStats(activeFlashcards), [activeFlashcards]);

  const totalActiveCards = activeFlashcards.length;
  const hasCards = totalActiveCards > 0;
  // stats.due already includes all cards due for review (including overdue cards)
  // so we don't need to add overdueCards.length separately
  const dueToday = stats.due;

  // Calculate streak (consecutive days with study sessions)
  const streak = useMemo(() => {
    if (state.studySessions.length === 0) return 0;
    
    const sortedSessions = [...state.studySessions]
      .map(s => new Date(s.date))
      .sort((a, b) => b.getTime() - a.getTime());
    
    let currentStreak = 0;
    let checkDate = new Date();
    checkDate.setHours(0, 0, 0, 0);
    
    for (let session of sortedSessions) {
      const sessionDate = new Date(session);
      sessionDate.setHours(0, 0, 0, 0);
      
      const diffDays = Math.floor((checkDate.getTime() - sessionDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diffDays === currentStreak) {
        currentStreak++;
      } else if (diffDays > currentStreak) {
        break;
      }
    }
    
    return currentStreak;
  }, [state.studySessions]);

  // Calculate progress percentage
  const progressPercentage = useMemo(() => {
    if (totalActiveCards === 0) return 0;
    const learned = state.flashcards.filter(c => c.status === 'learned').length;
    const total = state.flashcards.length;
    return total > 0 ? Math.round((learned / total) * 100) : 0;
  }, [state.flashcards, totalActiveCards]);

  // SVG circle calculations
  const radius = 82;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercentage / 100) * circumference;

  return (
    <div style={{ 
      position: 'relative', 
      zIndex: 2, 
      pointerEvents: 'auto',
      minHeight: '100vh'
    }}>
      {/* Top Navigation */}
      <div style={{ 
        position: 'fixed', 
        top: '20px', 
        right: '20px', 
        zIndex: 1000,
        display: 'flex',
        gap: '12px',
        pointerEvents: 'auto'
      }}>
        <button
          onClick={onViewFolders}
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            backdropFilter: 'blur(20px)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.3)',
            fontSize: '20px'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.1)';
            e.currentTarget.style.boxShadow = '0 8px 24px rgba(30, 144, 255, 0.4)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
            e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.3)';
          }}
          title="Manage Folders & Sets"
        >
          📁
        </button>
        
        <button
          onClick={onOpenSettings}
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            backdropFilter: 'blur(20px)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.3)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.1) rotate(45deg)';
            e.currentTarget.style.boxShadow = '0 8px 24px rgba(138, 43, 226, 0.4)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1) rotate(0deg)';
            e.currentTarget.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.3)';
          }}
          title="Settings"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3"/>
            <path d="M12 1v6m0 6v6m9-9h-6m-6 0H3"/>
          </svg>
        </button>
      </div>

      <div className="bento-grid">
        {/* Card 1: Quick Study (Reduced size) */}
        <div className="bento-card bento-quick-study">
          <h2 className="bento-card-title">
            <span>⚡</span>
            Quick Study
          </h2>
          <p className="bento-card-subtitle">
            {hasCards 
              ? `${totalActiveCards} cards ready to master`
              : 'Create your first set to start learning'}
          </p>
          
          {hasCards && (
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center',
              flex: 1,
              gap: '16px',
              padding: '20px 0'
            }}>
              <div style={{ 
                fontSize: '56px', 
                fontWeight: '900', 
                background: 'linear-gradient(135deg, #8a2be2, #1e90ff)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
                lineHeight: 1,
                marginBottom: '4px'
              }}>
                {progressPercentage}%
              </div>
              <div style={{ 
                fontSize: '13px', 
                color: 'var(--text-tertiary)', 
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '8px'
              }}>
                Mastered
              </div>
              <button
                onClick={onStartQuickStudy}
                style={{
                  padding: '14px 28px',
                  background: 'linear-gradient(135deg, #8a2be2, #1e90ff)',
                  border: 'none',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '15px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  boxShadow: '0 4px 12px rgba(138, 43, 226, 0.4)',
                  pointerEvents: 'auto',
                  width: '100%',
                  maxWidth: '200px'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(138, 43, 226, 0.6)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(138, 43, 226, 0.4)';
                }}
              >
                🚀 Start
              </button>
            </div>
          )}
          
          {!hasCards && (
            <div style={{
              marginTop: 'auto',
              textAlign: 'center',
              color: 'var(--text-tertiary)',
              fontSize: '14px'
            }}>
              Create a folder and set to begin your learning journey
            </div>
          )}
        </div>

        {/* Card 2: Streak */}
        <div className="bento-card bento-stat">
          <h2 className="bento-card-title">
            <span>🔥</span>
            Streak
          </h2>
          
          <div className="streak-container">
            <div className="streak-icon">🔥</div>
            <div className="streak-info">
              <span className="streak-number">{streak}</span>
              <div className="streak-label">Day{streak !== 1 ? 's' : ''}</div>
            </div>
          </div>
        </div>

        {/* Card 3: Due Today */}
        <div className="bento-card bento-stat">
          <h2 className="bento-card-title">
            <span>⏰</span>
            Due Today
          </h2>
          
          <div className="due-today-container">
            <span className="due-today-number">{dueToday}</span>
            <div className="due-today-label">Cards to Review</div>
          </div>
        </div>

        {/* Card 4: Activity Heatmap */}
        <div className="bento-card bento-heatmap">
          <h2 className="bento-card-title">
            <span>📊</span>
            Activity
          </h2>
          <p className="bento-card-subtitle">
            Your learning journey over the past 90 days
          </p>
          
          <ActivityHeatmap studySessions={state.studySessions} />
        </div>
      </div>
    </div>
  );
};

export default HomePage;
