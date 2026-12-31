// To add a league, write a file like nba.mjs and list it here. Leagues take turns day by day.
import { mlb } from './mlb.mjs';
import { nba } from './nba.mjs';
import { nfl } from './nfl.mjs';

/** Teams shown by city, so they need no "the". */
const CITY_NAMES = ['Cleveland', 'Washington'];

export const LEAGUES = [nfl, nba, mlb];

/** Every category in every league, with {team} templates expanded to one per team. */
export function allCategories(leagues = LEAGUES) {
  return leagues.flatMap((league) =>
    league.templates.flatMap((template) => {
      const base = { ...template, league, template: `${league.key}-${template.key}` };
      if (!template.label.includes('{team}')) {
        return [{ ...base, key: base.template, opponent: null }];
      }
      return league.opponents.map((code) => ({
        ...base,
        key: `${base.template}-${code.toLowerCase()}`,
        label: template.label.replace(
          '{team}',
          CITY_NAMES.includes(league.teams[code]) ? league.teams[code] : `the ${league.teams[code]}`,
        ),
        opponent: code,
      }));
    }),
  );
}
