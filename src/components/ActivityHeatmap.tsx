import React, { useMemo } from 'react';
import { StudySession } from '../types';

interface ActivityHeatmapProps {
  studySessions: StudySession[];
}

const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ studySessions }) => {
  // Generate last 90 days of activity data
  const heatmapData = useMemo(() => {
    const today = new Date();
    const days: { date: Date; level: number; count: number }[] = [];
    
    // Generate 90 days
    for (let i = 89; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      // Count study sessions on this day
      const sessionsOnDay = studySessions.filter(session => {
        const sessionDate = new Date(session.date);
        sessionDate.setHours(0, 0, 0, 0);
        return sessionDate.getTime() === date.getTime();
      });
      
      const count = sessionsOnDay.reduce((sum, s) => sum + s.cardsStudied, 0);
      
      // Calculate level (0-4 based on cards reviewed)
      let level = 0;
      if (count > 0) level = 1;
      if (count >= 10) level = 2;
      if (count >= 20) level = 3;
      if (count >= 40) level = 4;
      
      days.push({ date, level, count });
    }
    
    return days;
  }, [studySessions]);

  // Get month labels for the last 3 months
  const monthLabels = useMemo(() => {
    const months: string[] = [];
    const today = new Date();
    
    for (let i = 2; i >= 0; i--) {
      const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
      months.push(date.toLocaleDateString('en-US', { month: 'short' }));
    }
    
    return months;
  }, []);

  return (
    <div className="activity-heatmap">
      <div className="heatmap-months">
        {monthLabels.map((month, idx) => (
          <div key={idx} className="heatmap-month">{month}</div>
        ))}
      </div>
      
      <div className="heatmap-grid">
        {heatmapData.map((day, idx) => (
          <div
            key={idx}
            className="heatmap-cell"
            data-level={day.level}
            title={`${day.date.toLocaleDateString()}: ${day.count} cards reviewed`}
          />
        ))}
      </div>
      
      <div className="heatmap-legend">
        <span className="heatmap-legend-label">Less</span>
        <div className="heatmap-legend-scale">
          {[0, 1, 2, 3, 4].map(level => (
            <div
              key={level}
              className="heatmap-cell"
              data-level={level}
              style={{ width: '14px', height: '14px' }}
            />
          ))}
        </div>
        <span className="heatmap-legend-label">More</span>
      </div>
    </div>
  );
};

export default ActivityHeatmap;

