// To add a league, write a file like nba.mjs and list it here. Leagues take turns day by day.
import { nba } from './nba.mjs';
import { nfl } from './nfl.mjs';

export const LEAGUES = [nfl, nba];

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
          league.teams[code] === 'Washington' ? 'Washington' : `the ${league.teams[code]}`,
        ),
        opponent: code,
      }));
    }),
  );
}
