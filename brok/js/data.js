// "Huskeregler": one card per topic. Text uses the fraction markup from frac.js.
export const RULES = [
  {
    topic: 'figur',
    lines: [
      'Nevneren (under streken) sier hvor mange like deler det hele er delt i.',
      'Telleren (over streken) sier hvor mange av delene du har.',
      'Delene må være like store. Ellers er det ikke en brøk.',
    ],
    example: '[3/4]: delt i 4, og 3 er fargelagt.',
    figure: { shape: 'pie', parts: 4, shaded: [0, 1, 2] },
  },
  {
    topic: 'lik',
    lines: [
      'Når nevnerne er like, regner du bare med tellerne.',
      'Nevneren endrer seg ikke. Den sier bare hvor store bitene er.',
      'Blir telleren større enn nevneren, kan du gjøre svaret om til blandet tall.',
    ],
    example: '[3/4] + [3/4] = [6/4] = [1 2/4] = [1 1/2]',
  },
  {
    topic: 'forkort',
    lines: [
      'Del telleren og nevneren med det samme tallet.',
      'Brøken blir like stor, men med færre og større biter.',
      'Prøv å dele med 2, 3 eller 5. Fortsett til ingen tall går opp i begge.',
    ],
    example: '[8/10] = [8:2/10:2] = [4/5]',
  },
  {
    topic: 'utvid',
    lines: [
      'Gang telleren og nevneren med det samme tallet.',
      'Brøken blir like stor, men med flere og mindre biter.',
      'Pass på: du skal gange, ikke plusse.',
    ],
    example: '[4/6] = [4·5/6·5] = [20/30]',
  },
  {
    topic: 'ulik',
    lines: [
      'Du kan bare legge sammen eller trekke fra når nevnerne er like.',
      'Finn en fellesnevner: et tall som begge nevnerne går opp i.',
      'Utvid brøkene så de får fellesnevneren. Regn så med tellerne.',
    ],
    example: '[2/3] + [1/6] = [4/6] + [1/6] = [5/6]',
  },
  {
    topic: 'uekte',
    lines: [
      'Uekte brøk: telleren er større enn nevneren, for eksempel [7/5].',
      'Til blandet tall: del telleren på nevneren. Svaret er de hele, resten er den nye telleren.',
      'Til uekte brøk: gang det hele tallet med nevneren, og legg til telleren.',
    ],
    example: '[13/3] = [4 1/3], fordi 13 : 3 = 4 med 1 i rest.  [2 2/4] = [10/4], fordi 2 · 4 + 2 = 10.',
  },
  {
    topic: 'blandet',
    lines: [
      'Regn de hele tallene for seg og brøkene for seg.',
      'Blir brøkdelen 1 eller mer, flytter du en hel over til de hele tallene.',
      'Ved minus: er brøken du trekker fra størst, låner du 1 hel først.',
    ],
    example: '[3 3/5] + [5 4/5] = 8 + [7/5] = 8 + [1 2/5] = [9 2/5]',
  },
  {
    topic: 'hverdag',
    lines: [
      '1 liter = 10 desiliter. 1 kilo = 1000 gram. 1 time = 60 minutter. 1 meter = 100 centimeter.',
      'Finn én del først: del på nevneren. Gang så med telleren.',
      'Til desimaltall: gjør nevneren om til 10, 100 eller 1000.',
    ],
    example: '[3/4] liter = 7,5 dL. [3/4] kilo = 750 g. [3/4] = [75/100] = 0,75.',
  },
];
