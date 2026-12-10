import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import LeaderboardTable from './LeaderboardTable';

let mockTeamsDocs = [];
let mockLeaderboardDocs = [];
let mockCurrentUser = null;
let mockUserDocData = null;

jest.mock('../firebase-config', () => ({
  auth: {
    onAuthStateChanged: (cb) => {
      cb(mockCurrentUser);
      return () => {};
    }
  },
  db: {
    collection: (name) => {
      if (name === 'users') {
        return {
          doc: () => ({
            get: async () => ({
              exists: Boolean(mockUserDocData),
              data: () => mockUserDocData
            })
          }),
          where: () => ({
            get: async () => ({ forEach: () => {} })
          })
        };
      }
      if (name === 'tournaments') {
        return {
          doc: () => ({
            collection: (sub) => ({
              onSnapshot: (cb) => {
                const raw = sub === 'teams' ? mockTeamsDocs : mockLeaderboardDocs;
                cb({
                  forEach: (fn) => raw.forEach((item) => fn({ id: item.id, data: () => item }))
                });
                return () => {};
              }
            })
          })
        };
      }
      return {};
    }
  }
}));

jest.mock('axios', () => ({ post: jest.fn() }));

describe('LeaderboardTable pagination and Your Score', () => {
  beforeEach(() => {
    localStorage.clear();
    mockCurrentUser = null;
    mockUserDocData = null;
    mockTeamsDocs = [];
    mockLeaderboardDocs = [];

    for (let i = 1; i <= 23; i++) {
      const padded = String(i).padStart(2, '0');
      const tag = `#TAG${padded}`;
      mockTeamsDocs.push({
        id: `discord:${1000 + i}`,
        playerTag: tag,
        discordUsername: `player_${padded}`,
        discordId: `${1000 + i}`
      });
      mockLeaderboardDocs.push({
        id: tag,
        playerTag: tag,
        discordUsername: `player_${padded}`,
        discordId: `${1000 + i}`,
        totalScore: (24 - i) * 100,
        matchesPlayed: 24 - i,
        eligibleBattlesCount: 24 - i
      });
    }
  });

  test('renders 10 players per page with Previous/Next pagination controls and login prompt when logged out', () => {
    render(<LeaderboardTable tournamentId="t1" tournamentCategory="trophy" currentPlayerTag="" />);

    const yourScore = screen.getByRole('region', { name: /Your Tournament Score/i });
    expect(within(yourScore).getByText(/Your Score/i)).toBeInTheDocument();
    expect(within(yourScore).getByRole('button', { name: /Login with Discord/i })).toBeInTheDocument();

    const tableRegion = screen.getByRole('region', { name: /Tournament leaderboard table/i });
    expect(within(tableRegion).getByText('player_01')).toBeInTheDocument();
    expect(within(tableRegion).getByText('player_10')).toBeInTheDocument();
    expect(within(tableRegion).queryByText('player_11')).not.toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /Leaderboard pagination/i });
    const prevBtn = within(nav).getByRole('button', { name: /Previous/i });
    const nextBtn = within(nav).getByRole('button', { name: /Next/i });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();
    expect(nav).toHaveTextContent('Page 1 of 3');

    fireEvent.click(nextBtn);
    expect(within(tableRegion).getByText('player_11')).toBeInTheDocument();
    expect(within(tableRegion).getByText('player_20')).toBeInTheDocument();
    expect(within(tableRegion).queryByText('player_01')).not.toBeInTheDocument();
    expect(within(tableRegion).getByText('#11')).toBeInTheDocument();
    expect(nav).toHaveTextContent('Page 2 of 3');
    expect(prevBtn).toBeEnabled();

    fireEvent.click(nextBtn);
    expect(within(tableRegion).getByText('player_21')).toBeInTheDocument();
    expect(within(tableRegion).getByText('player_23')).toBeInTheDocument();
    expect(nextBtn).toBeDisabled();
    expect(nav).toHaveTextContent('Page 3 of 3');

    fireEvent.click(prevBtn);
    expect(within(tableRegion).getByText('player_11')).toBeInTheDocument();
  });

  test('keeps logged-in player rank and score visible in Your Score even when player is on page 2', async () => {
    mockCurrentUser = { uid: 'discord:1015' };
    mockUserDocData = {
      username: 'player_15',
      discordId: '1015',
      brawlStarsTag: '#TAG15'
    };

    render(<LeaderboardTable tournamentId="t1" tournamentCategory="trophy" currentPlayerTag="#TAG15" />);

    const yourScore = screen.getByRole('region', { name: /Your Tournament Score/i });
    expect(await within(yourScore).findByText('player_15')).toBeInTheDocument();
    expect(within(yourScore).getAllByText('#15').length).toBeGreaterThan(0);
    expect(within(yourScore).getByText('900')).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /Leaderboard pagination/i });
    expect(nav).toHaveTextContent('Page 1 of 3');

    fireEvent.click(within(yourScore).getByRole('button', { name: /Jump to Page 2/i }));
    expect(nav).toHaveTextContent('Page 2 of 3');
  });

  test('shows suitable empty state for logged-in player with zero tournament score', async () => {
    mockCurrentUser = { uid: 'discord:9999' };
    mockUserDocData = {
      username: 'rookie_player',
      discordId: '9999',
      brawlStarsTag: '#NEW99'
    };

    render(<LeaderboardTable tournamentId="t1" tournamentCategory="trophy" currentPlayerTag="#NEW99" />);

    const yourScore = screen.getByRole('region', { name: /Your Tournament Score/i });
    expect(await within(yourScore).findByText('Unranked')).toBeInTheDocument();
    expect(within(yourScore).getByText(/No tournament score recorded yet/i)).toBeInTheDocument();
  });
});
