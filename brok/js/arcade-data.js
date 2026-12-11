// Arcade game list and badge thresholds. Kept separate so badges.js does not depend on the UI.
export const ARCADE = [
  {
    id: 'jakt', name: 'Brøkjakt', icon: '🎯', unit: 'poeng',
    desc: 'Stemmer regnestykket? Svar så fort du kan.',
    rules: '60 sekunder. Feil svar koster 3 sekunder.',
  },
  {
    id: 'pizza', name: 'Pizzabakeren', icon: '🍕', unit: 'pizzaer',
    desc: 'Kundene bestiller brøker. Fargelegg riktig del av pizzaen og server.',
    rules: '60 sekunder. Feil pizza koster 3 sekunder. Bestillingene blir vanskeligere.',
  },
  {
    id: 'stafett', name: 'Regnestafett', icon: '⚡', unit: 'svar',
    desc: 'Regn ut og skriv svaret. Så mange du klarer på 90 sekunder.',
    rules: 'Du kan hoppe over en oppgave, men det koster 5 sekunder.',
  },
];

export const ARCADE_TIERS = [
  { id: 'jakt', name: 'Brøkjakt', icons: ['🎯', '🏹', '🦅'], goals: [10, 20, 30], desc: (g) => `${g} poeng i Brøkjakt` },
  { id: 'pizza', name: 'Pizzabakeren', icons: ['🍕', '👨‍🍳', '🏆'], goals: [5, 10, 15], desc: (g) => `${g} pizzaer i Pizzabakeren` },
  { id: 'stafett', name: 'Regnestafett', icons: ['⚡', '🏃', '🚀'], goals: [5, 10, 15], desc: (g) => `${g} svar i Regnestafett` },
];

export const arcadeById = (id) => ARCADE.find((a) => a.id === id) || null;
