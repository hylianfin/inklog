import type { BattleDetails, BattlePlayer } from '../database/schema.js';

type Team = BattlePlayer['team'];

/**
 * What a battle in a list shows of its details: how each team did and the
 * colour of its ink. "Our" team is the one that `team` was on, because someone
 * can see a battle that a player on the other side uploaded.
 */
export function scoreSeenFrom(details: BattleDetails, team: Team = 'our') {
  const teams = {
    our: {
      percent: details.ourTeamPercent,
      count: details.ourTeamCount,
      color: details.ourTeamColor,
    },
    their: {
      percent: details.theirTeamPercent,
      count: details.theirTeamCount,
      color: details.theirTeamColor,
    },
    // Only a Tricolor battle has one, and that is never decided by a count.
    third: {
      percent: details.thirdTeamPercent,
      count: undefined,
      color: details.thirdTeamColor,
    },
  };
  const our = teams[seenFrom('our', team)];
  const their = teams[seenFrom('their', team)];
  const third = teams[seenFrom('third', team)];

  return {
    ourTeamPercent: our.percent,
    theirTeamPercent: their.percent,
    thirdTeamPercent: third.percent,
    ourTeamCount: our.count,
    theirTeamCount: their.count,
    ourTeamColor: our.color,
    theirTeamColor: their.color,
    thirdTeamColor: third.color,
  };
}

/** Trades places between the uploader's team and the one that is looking. */
const seenFrom = (team: Team, viewer: Team): Team =>
  team === viewer ? 'our' : team === 'our' ? viewer : team;
