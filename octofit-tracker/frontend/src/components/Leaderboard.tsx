import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type LeaderboardEntry = { teamName: string; totalPoints: number; rank: number };

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getJson<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then((data) => setLeaderboard(data.leaderboard))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Unable to load leaderboard'));
  }, []);
  return (
    <CapabilityCard title="Leaderboard" description="Compare team point totals.">
      {error ? <p role="alert">Unable to load leaderboard: {error}</p> : null}
      {!error && leaderboard === null ? <p role="status">Loading leaderboard...</p> : null}
      {!error && leaderboard?.length === 0 ? <p>No leaderboard rankings yet.</p> : null}
      {!error && leaderboard?.length ? (
        <ol className="list-group list-group-numbered">
          {leaderboard.map((entry) => (
            <li className="list-group-item d-flex justify-content-between" key={entry.teamName}>
              <span>{entry.teamName}</span><span>{entry.totalPoints} points</span>
            </li>
          ))}
        </ol>
      ) : null}
    </CapabilityCard>
  );
}
