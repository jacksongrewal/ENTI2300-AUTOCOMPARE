// Beyond the Sticker Price: browser-only prototype of a "real cost" receipt for car buyers.
// Everything runs client-side. State lives in memory only, so every visit starts from the examples.
// "Copy share link" puts the current comparison in a link; opening that link loads it once.
// Dealer reviews, trade-in values and resale values are sample data for demonstration.
'use strict';

/* ---------- Field definitions ---------- */

const DEAL = [
  ['price', 'Advertised price ($)'],
  ['quote', "Dealer's quote before GST ($)"],
  ['downPayment', 'Down payment ($)'],
  ['tradeIn', 'Trade-in value ($)'],
  ['interestRate', 'Annual interest rate (%)'],
  ['loanTerm', 'Loan term (months)'],
  ['taxRate', 'Sales tax rate (%)']
];
const OWNERSHIP = [
  ['insurance', 'Insurance'],
  ['fuel', 'Fuel / charging'],
  ['maintenance', 'Maintenance'],
  ['tires', 'Tires reserve'],
  ['winter', 'Winter tires and swaps'],
  ['repairs', 'Repairs reserve'],
  ['parking', 'Parking'],
  ['tickets', 'Tickets / fines'],
  ['other', 'Other costs']
];
const DEAL_IDS = DEAL.map(([id]) => id);
const LOAN_IDS = ['downPayment', 'interestRate', 'loanTerm'];
const OWNERSHIP_IDS = OWNERSHIP.map(([id]) => id);
const FORECAST_IDS = ['insurance', 'fuel', 'maintenance', 'tires', 'winter', 'repairs'];
const FIELD_IDS = [...DEAL_IDS, 'age', ...OWNERSHIP_IDS];
// Field order used by share links created before the quote and age fields existed.
const LEGACY_FIELD_IDS = ['price', 'downPayment', 'tradeIn', 'interestRate', 'loanTerm', 'taxRate', 'insurance', 'fuel', 'maintenance', 'repairs', 'tires', 'parking', 'tickets', 'other'];
const MAX_VEHICLES = 3;
const DISTANCE_DEFAULT = '15000';
const BUDGET_SHARE = 0.2; // rule of thumb: all car costs under about 20% of take-home pay
const catalog = typeof vehicleCatalog === 'undefined' ? {} : vehicleCatalog;
// Specifications matched to catalog rows: [horsepower, curb weight kg, cylinders, seats, 0-100 km/h seconds].
const specs = typeof vehicleSpecs === 'undefined' ? null : vehicleSpecs;

const fuels = {
  X: { name: 'Regular gasoline', rate: 1.60, unit: 'L' },
  Z: { name: 'Premium gasoline', rate: 1.85, unit: 'L' },
  D: { name: 'Diesel', rate: 1.70, unit: 'L' },
  E: { name: 'E85', rate: 1.55, unit: 'L' },
  N: { name: 'Natural gas', rate: 1.25, unit: 'm³' },
  B: { name: 'Electric' },
};
const electricityRate = 0.17;
const plugInChargeShare = 0.5;

// Each vehicle keeps its color slot for life: color follows the vehicle, not its position.
const VEHICLE_COLORS = ['#257de0', '#f47230', '#00b894'];
const VEHICLE_LETTERS = ['A', 'B', 'C'];

// Cost categories for the stacked bars (palette validated for color-vision deficiency).
const CATEGORIES = [
  { label: 'Loan payment', color: '#f2a600', get: (v, r) => r.payment },
  { label: 'Insurance', color: '#ee7fac', get: v => v.insurance },
  { label: 'Fuel / charging', color: '#008a17', get: v => v.fuel },
  { label: 'Maintenance & tires', color: '#6a4ce2', get: v => v.maintenance + v.tires + v.winter },
  { label: 'Repairs reserve', color: '#367c80', get: v => v.repairs },
  { label: 'Parking, fines & other', color: '#ec4647', get: v => v.parking + v.tickets + v.other }
];

// Illustrative example vehicles (round, plausible numbers, not quotes).
const PRESETS = {
  'New car example': { price: 30000, downPayment: 5000, tradeIn: 0, interestRate: 7, loanTerm: 60, taxRate: 5, age: 0, insurance: 250, fuel: 180, maintenance: 75, repairs: 50, tires: 30 },
  'Used car example': { price: 18000, downPayment: 2000, tradeIn: 0, interestRate: 8.5, loanTerm: 48, taxRate: 5, age: 5, insurance: 210, fuel: 170, maintenance: 90, repairs: 90, tires: 30 },
  'Compact sedan (new)': { price: 26000, downPayment: 3000, tradeIn: 0, interestRate: 6.5, loanTerm: 60, taxRate: 5, age: 0, insurance: 220, fuel: 150, maintenance: 60, repairs: 30, tires: 25 },
  'Midsize SUV (new)': { price: 42000, downPayment: 5000, tradeIn: 0, interestRate: 6.9, loanTerm: 72, taxRate: 5, age: 0, insurance: 280, fuel: 240, maintenance: 85, repairs: 40, tires: 40 },
  'Pickup truck (new)': { price: 55000, downPayment: 6000, tradeIn: 0, interestRate: 7.4, loanTerm: 84, taxRate: 5, age: 0, insurance: 310, fuel: 330, maintenance: 100, repairs: 50, tires: 50 },
  'Electric vehicle (new)': { price: 48000, downPayment: 5000, tradeIn: 0, interestRate: 5.9, loanTerm: 72, taxRate: 5, age: 0, insurance: 290, fuel: 70, maintenance: 40, repairs: 30, tires: 45 },
  'Used commuter car': { price: 12000, downPayment: 2000, tradeIn: 0, interestRate: 9.5, loanTerm: 36, taxRate: 5, age: 8, insurance: 200, fuel: 160, maintenance: 90, repairs: 100, tires: 30 }
};

// Fictional dealers with sample review data. A full product would consolidate real review sites.
const DEALERS = {
  a: {
    name: 'Sample Dealer A', kind: 'Franchise dealer', score: 4.6, reviews: 1284, verdict: 'strong',
    sources: [['Google', 4.7, 812], ['Facebook', 4.5, 301], ['DealerRater', 4.4, 171]],
    priceMatch: 94,
    praise: ['The price on the ad was the price on the bill', 'No pressure in the finance office'],
    watch: ['Service bookings fill up weeks ahead']
  },
  b: {
    name: 'Sample Dealer B', kind: 'Franchise dealer', score: 3.4, reviews: 642, verdict: 'mixed',
    sources: [['Google', 3.6, 402], ['Facebook', 3.2, 158], ['DealerRater', 3.1, 82]],
    priceMatch: 61,
    praise: ['Large selection on the lot', 'Friendly sales staff'],
    watch: ['"Mandatory" add-ons appearing at signing', 'Pressure to stretch the loan term']
  },
  c: {
    name: 'Sample Dealer C', kind: 'Independent used-car lot', score: 2.3, reviews: 187, verdict: 'caution',
    sources: [['Google', 2.4, 121], ['Facebook', 2.1, 49], ['DealerRater', 2.2, 17]],
    priceMatch: 38,
    praise: ['Low advertised prices'],
    watch: ['Quotes well above the advertised price', 'Vehicle history not shared up front', 'Slow to respond after the sale']
  },
  p: { name: 'Private seller', kind: 'For example, Facebook Marketplace', isPrivate: true }
};
// Cities the listing search covers, with Kijiji's location codes.
const CITIES = {
  calgary: { name: 'Calgary', kijiji: 'l1700199' },
  edmonton: { name: 'Edmonton', kijiji: 'l1700203' }
};
const VERDICTS = { strong: 'Strong reputation', mixed: 'Mixed reputation', caution: 'Caution' };
const SOURCE_LABELS = { nrcan: 'NRCan rating', specs: 'Spec-based estimate', estimate: 'Our estimate', yours: 'Your number', example: 'Example', none: 'Add yours' };

/* ---------- Formatting helpers ---------- */

const money = n => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(n);
const money0 = n => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(n);
const moneyCompact = n => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', notation: 'compact', maximumFractionDigits: 1 }).format(n);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const years = n => `${n} year${n === 1 ? '' : 's'}`;
const plain = n => String(Math.round(n * 100) / 100);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/* ---------- State ---------- */

function makeVehicle(slot, name, values, extra = {}) {
  const v = {};
  FIELD_IDS.forEach(id => { v[id] = String(values[id] ?? (id === 'quote' ? '' : 0)); });
  // dealer 'x' is a real dealership the buyer looked up: dealerName and dealerScore hold what they found.
  // search is the buyer's own text for the deal lookup; empty means "use the chosen vehicle".
  return { slot, name, values: v, manual: [], lookup: null, distance: DISTANCE_DEFAULT, dealer: '', dealerName: '', dealerScore: '', search: '', winterSet: false, tank: '', financing: true, ...extra };
}

// The opening comparison tells the story: the quote that grew at signing versus the trusted dealer.
// Financing offers to compare with the deal's own loan. The first two are sample offers; the third is blank.
const OFFER_COUNT = 3;
function defaultOffers() {
  return [
    { name: 'Sample bank', rate: '7.49', term: '72' },
    { name: 'Sample credit union', rate: '6.2', term: '60' },
    { name: '', rate: '', term: '' }
  ];
}

function defaultState() {
  return {
    active: 0,
    horizon: 5,
    view: 'year',
    city: 'calgary',
    income: '',
    offers: defaultOffers(),
    vehicles: [
      makeVehicle(0, 'New car example', { ...PRESETS['New car example'], quote: 32400 }, { dealer: 'b' }),
      defaultUsedVehicle()
    ]
  };
}

// A real used vehicle from the catalog, so the government rating and the specifications show on first load.
function defaultUsedVehicle() {
  const year = '2019', make = 'Honda', model = 'Civic Sedan';
  const index = (catalog[year] || []).findIndex(row => row[0] === make && row[1] === model && row[3] === '1.5 L');
  const values = { ...PRESETS['Used car example'], quote: 18000 };
  if (index === -1) return makeVehicle(1, 'Used car example', values, { dealer: 'a' });
  const age = Math.max(0, new Date().getFullYear() - Number(year));
  return makeVehicle(1, `${year} ${make} ${model}`, { ...values, age }, { dealer: 'a', lookup: { year, make, model, index } });
}

let state = loadFromHash() || defaultState();
clearHash();

// How costs are shown: 'year' averages them per year of ownership, 'term' totals them over each
// vehicle's own loan term, 'custom' totals them over the chosen number of years.
const perYear = () => state.view === 'year';
function monthsFor(v) { return state.view === 'term' && !v.cash ? v.loanTerm : state.horizon * 12; }
const span = M => (M % 12 === 0 ? years(M / 12) : `${M} months`);
const viewPhrase = () => (perYear() ? 'per year' : state.view === 'term' ? 'over the loan term' : `over ${years(state.horizon)}`);

function activeVehicle() { return state.vehicles[state.active]; }
function vehicleName(veh) { return veh.name.trim() || `Vehicle ${VEHICLE_LETTERS[veh.slot]}`; }
// The seller for a vehicle: a sample dealer, a private seller, or a dealership the buyer looked up.
function dealerFor(veh) {
  if (veh.dealer !== 'x') return DEALERS[veh.dealer] || null;
  const n = Number(veh.dealerScore);
  const score = veh.dealerScore.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 5 ? n : null;
  return {
    name: veh.dealerName.trim() || 'Dealership', kind: 'Looked up by you', custom: true, score,
    verdict: score === null ? null : score >= 4.2 ? 'strong' : score >= 3 ? 'mixed' : 'caution'
  };
}
function ratingFor(veh) { return veh.lookup ? catalog[veh.lookup.year]?.[veh.lookup.index] : undefined; }
// Specifications for the chosen vehicle, or null when the specifications dataset has no match for it.
function specFor(veh) {
  if (!specs || !ratingFor(veh)) return null;
  const record = specs.records[specs.rows[veh.lookup.year]?.[veh.lookup.index]];
  if (!record) return null;
  const [hp, kg, cylinders, seats, accel] = record;
  return { hp, kg, cylinders, seats, accel };
}

/* ---------- Calculation ---------- */

// Returns { ok, values (numbers), invalid: Set of field ids, sources: where each running cost came from }.
function parseVehicle(veh) {
  const values = {};
  const invalid = new Set();
  const sources = {};
  const check = id => {
    const raw = String(veh.values[id] ?? '').trim();
    if (id === 'quote' && raw === '') { values.quote = null; return; }
    const n = Number(raw);
    const bad = raw === '' || !Number.isFinite(n) || n < 0 ||
      (id === 'loanTerm' && (!Number.isInteger(n) || n < 1 || n > 600)) ||
      (id === 'interestRate' && n > 100) || (id === 'taxRate' && n > 100) ||
      (id === 'age' && n > 60);
    if (bad) invalid.add(id);
    values[id] = n;
  };
  // Paid in cash: there is no loan, so the down payment, rate and term are not used or checked.
  values.cash = !veh.financing;
  [...DEAL_IDS, 'age'].forEach(id => {
    if (values.cash && LOAN_IDS.includes(id)) values[id] = id === 'loanTerm' ? 1 : 0;
    else check(id);
  });

  const rating = ratingFor(veh);
  let forecast = null;
  if (rating) {
    const km = Number(veh.distance);
    if (!veh.distance.trim() || !Number.isFinite(km) || km < 0 || !Number.isInteger(km)) invalid.add('distance');
    else forecast = forecastOwnership(rating, values.age, km, values.price, specFor(veh), veh.winterSet);
  }
  OWNERSHIP_IDS.forEach(id => {
    const manual = veh.manual.includes(id);
    // The winter line is only forecast once the buyer ticks "Winter tire set".
    const noWinter = id === 'winter' && !veh.winterSet;
    if (forecast && FORECAST_IDS.includes(id) && !manual && !noWinter) {
      values[id] = forecast[id];
      sources[id] = id === 'fuel' ? 'nrcan' : forecast.specBased.includes(id) ? 'specs' : 'estimate';
    } else {
      check(id);
      sources[id] = manual ? 'yours' : FORECAST_IDS.includes(id) && !noWinter ? 'example' : 'none';
    }
  });
  return { ok: invalid.size === 0, values, invalid, sources, forecast };
}

// Fixed-rate monthly payment for an amount financed at a yearly rate (%) over a term in months.
function loanPayment(financed, ratePct, term) {
  const rate = ratePct / 1200;
  return financed === 0 ? 0
    : rate === 0 ? financed / term
    : financed * rate / (-Math.expm1(-term * Math.log1p(rate)));
}

// Monthly figures. GST applies after the trade-in is subtracted; financing uses the quote when there is one.
function estimate(v) {
  const base = v.quote ?? v.price;
  const tax = Math.max(0, base - v.tradeIn) * v.taxRate / 100;
  // What is left to pay after the trade-in: all of it up front when paying cash, otherwise the down payment.
  const owing = Math.max(0, base + tax - v.tradeIn);
  const upfront = v.cash ? owing : Math.min(v.downPayment, owing);
  const financed = owing - upfront;
  const rate = v.interestRate / 1200;
  const payment = loanPayment(financed, v.interestRate, v.loanTerm);
  const running = OWNERSHIP_IDS.reduce((sum, id) => sum + v[id], 0);
  const interest = payment * v.loanTerm - financed;
  return { base, addOns: base - v.price, tax, upfront, financed, rate, payment, running, interest, total: payment + running };
}

// Share of the original value a vehicle keeps at a given age. Illustrative curve, not market data:
// about 20% lost in the first year, then about 13% a year.
function retention(age) {
  return Math.max(0.05, age <= 1 ? 1 - 0.2 * age : 0.8 * Math.pow(0.87, age - 1));
}

// Figures for an ownership period of M months: the real cost is everything the buyer does not get back.
function period(v, r, M) {
  const paid = Math.min(M, v.loanTerm);
  const growth = Math.pow(1 + r.rate, paid);
  let owed = paid >= v.loanTerm || r.financed === 0 ? 0
    : r.rate === 0 ? r.financed - r.payment * paid
    : r.financed * growth - r.payment * (growth - 1) / r.rate;
  owed = Math.max(0, owed);
  const interestPaid = Math.max(0, r.payment * paid - (r.financed - owed));
  const resale = v.price * retention(v.age + M / 12) / retention(v.age);
  const depreciation = v.price - resale;
  const runningTotal = r.running * M;
  return {
    owed, interestPaid, resale, depreciation, runningTotal,
    real: depreciation + r.addOns + r.tax + interestPaid + runningTotal,
    cash: cumulative(v, r, M)
  };
}

// Cash spent by the end of month m: what was paid up front + loan payments made so far + running costs.
function cumulative(v, r, m) {
  return r.upfront + r.payment * Math.min(m, v.loanTerm) + r.running * m;
}

function forecastOwnership(vehicle, age, annualDistance, price, spec, winterSet) {
  const [, , vehicleClass, , , fuelCode, liquid, electric, blended] = vehicle;
  const fuel = fuels[fuelCode];
  const monthlyKm = annualDistance / 12;
  const electricShare = electric && liquid ? plugInChargeShare : Number(Boolean(electric));
  const liquidCost = liquid ? (liquid * (1 - electricShare) + blended * electricShare) * fuel.rate : 0;
  const energy = (liquidCost + electric * electricShare * electricityRate) * monthlyKm / 100;

  // Budgeting formulas. With specifications they use the model's own power, weight and engine size;
  // without them they fall back to a broad vehicle class.
  const largeVehicle = /utility|pickup|van/i.test(vehicleClass);
  const specBased = [];
  let powerLoad = 0;
  if (spec?.hp) {
    // More power for the weight costs more to insure: about 110 hp per tonne is a typical compact car.
    powerLoad = spec.kg ? clamp((spec.hp / (spec.kg / 1000) - 110) * 0.35, -10, 60) : clamp((spec.hp - 160) * 0.15, -10, 60);
    specBased.push('insurance');
  }
  const insurance = Math.min(350, 110 + price * 0.0015 + powerLoad + (largeVehicle ? 20 : 0));
  let perKm = largeVehicle ? 0.04 : 0.025;
  if (spec?.cylinders) { perKm = 0.02 + spec.cylinders * 0.0025; specBased.push('maintenance'); }
  const maintenance = (fuelCode === 'B' ? 25 : 35) + monthlyKm * perKm;
  let tireRate = largeVehicle ? 0.025 : 0.018;
  if (spec?.kg) { tireRate = 0.006 + spec.kg * 0.00001; specBased.push('tires'); }
  // With a winter set, the regular tires cover about 7 months of the year. The winter line is a set
  // bought for about $1,000 ($1,300 for larger vehicles) and used for 5 winters, plus two $90 swaps a year.
  const tires = monthlyKm * tireRate * (winterSet ? 7 / 12 : 1);
  const winter = winterSet ? (largeVehicle ? 1300 : 1000) / 60 + 15 : 0;
  const repairs = 25 + Math.min(age, 20) * 5 + monthlyKm * 0.012 + (largeVehicle ? 15 : 0);

  const assumptions = [
    `${annualDistance.toLocaleString('en-CA')} km a year`,
    liquid ? `${fuel.name.toLowerCase()} at ${money(fuel.rate)}/${fuel.unit}` : '',
    electric ? `electricity at ${money(electricityRate)}/kWh` : '',
    electric && liquid ? `${plugInChargeShare * 100}% of distance on battery` : '',
  ].filter(Boolean);
  return { fuel: energy, insurance, maintenance, tires, winter, repairs, assumptions, specBased };
}

function results() {
  const income = Number(state.income);
  return state.vehicles.map((veh, index) => {
    const parsed = parseVehicle(veh);
    const M = parsed.ok ? monthsFor(parsed.values) : null;
    let r = parsed.ok ? estimate(parsed.values) : null;
    let p = r ? period(parsed.values, r, M) : null;
    if (!r || ![...Object.values(r), ...Object.values(p)].every(Number.isFinite)) { r = null; p = null; }
    return {
      veh, index, name: vehicleName(veh), color: VEHICLE_COLORS[veh.slot],
      v: parsed.values, invalid: parsed.invalid, sources: parsed.sources, forecast: parsed.forecast,
      r, p, M, cash: p ? p.cash : null,
      // The headline figure: real cost averaged per year, or the total for the period.
      shown: p ? (perYear() ? p.real * 12 / M : p.real) : null,
      spec: specFor(veh),
      dealer: dealerFor(veh),
      share: r && income > 0 ? r.total / income : null
    };
  });
}

/* ---------- Tabs ---------- */

function renderTabs() {
  $('tabs').innerHTML = state.vehicles.map((veh, i) => `
    <button type="button" role="tab" id="tab-${i}" class="tab" aria-selected="${i === state.active}" aria-controls="calculator" tabindex="${i === state.active ? 0 : -1}" data-index="${i}">
      <span class="swatch" style="background:${VEHICLE_COLORS[veh.slot]}"></span>
      <span class="tab-name">${esc(vehicleName(veh))}</span>
    </button>`).join('');
  $('calculator').setAttribute('aria-labelledby', `tab-${state.active}`);
  const full = state.vehicles.length >= MAX_VEHICLES;
  $('add-vehicle').disabled = full;
  $('add-vehicle').textContent = full ? 'Up to 3 vehicles' : '+ Add vehicle';
  $('remove-vehicle').hidden = state.vehicles.length <= 1;
}

$('tabs').addEventListener('click', e => {
  const tab = e.target.closest('[role="tab"]');
  if (tab) selectVehicle(Number(tab.dataset.index));
});
$('tabs').addEventListener('keydown', e => {
  const n = state.vehicles.length;
  let next = null;
  if (e.key === 'ArrowRight') next = (state.active + 1) % n;
  if (e.key === 'ArrowLeft') next = (state.active - 1 + n) % n;
  if (e.key === 'Home') next = 0;
  if (e.key === 'End') next = n - 1;
  if (next !== null) {
    e.preventDefault();
    selectVehicle(next);
    $(`tab-${next}`).focus();
  }
});

function selectVehicle(i) {
  state.active = i;
  renderTabs();
  renderForm();
  update();
}

$('add-vehicle').addEventListener('click', () => {
  if (state.vehicles.length >= MAX_VEHICLES) return;
  const used = new Set(state.vehicles.map(v => v.slot));
  const slot = [0, 1, 2].find(s => !used.has(s));
  const current = activeVehicle();
  const copy = makeVehicle(slot, `Vehicle ${VEHICLE_LETTERS[slot]}`, current.values, {
    manual: [...current.manual],
    lookup: current.lookup && { ...current.lookup },
    distance: current.distance,
    dealer: current.dealer,
    dealerName: current.dealerName,
    dealerScore: current.dealerScore,
    search: current.search,
    winterSet: current.winterSet,
    financing: current.financing,
    tank: current.tank
  });
  state.vehicles.push(copy);
  selectVehicle(state.vehicles.length - 1);
  $('vehicle-name').focus();
  $('vehicle-name').select();
});

$('remove-vehicle').addEventListener('click', () => {
  if (state.vehicles.length <= 1) return;
  state.vehicles.splice(state.active, 1);
  state.active = Math.max(0, state.active - 1);
  selectVehicle(state.active);
  $(`tab-${state.active}`).focus();
});

/* ---------- Form ---------- */

function fieldHTML([id, label]) {
  const isTerm = id === 'loanTerm';
  const extra = id === 'quote' ? ' placeholder="Not quoted yet"' : '';
  return `<div class="field" data-deal="${id}">
    <label for="${id}">${label}</label>
    <input id="${id}" name="${id}" type="number" inputmode="decimal" min="${isTerm ? 1 : 0}" step="${isTerm ? 1 : '0.01'}" aria-describedby="${id}-error"${extra}>
    <span class="field-error" id="${id}-error"></span>
  </div>`;
}
$('deal-fields').innerHTML = DEAL.map(fieldHTML).join('');
$('cost-rows').innerHTML = OWNERSHIP.map(([id, label]) => `<div class="cost-row">
    <label for="${id}">${label}</label>
    <div class="money-input"><input id="${id}" name="${id}" type="number" inputmode="decimal" min="0" step="1" aria-describedby="${id}-src ${id}-error"><span>/ month</span></div>
    <span class="src" id="${id}-src"></span>
    <button type="button" class="link-btn" data-reset="${id}" hidden>Use estimate</button>
    <span class="field-error" id="${id}-error"></span>
  </div>`).join('');
$('preset').insertAdjacentHTML('beforeend', Object.keys(PRESETS).map(name => `<option>${esc(name)}</option>`).join(''));
$('dealer').replaceChildren(new Option('Not chosen yet', ''), new Option('Look up a real dealership…', 'x'), ...Object.entries(DEALERS).map(([key, d]) => new Option(`${d.name} · ${d.kind}`, key)));

function renderForm() {
  const veh = activeVehicle();
  $('vehicle-name').value = veh.name;
  [...DEAL_IDS, 'age'].forEach(id => { $(id).value = veh.values[id]; });
  $('distance').value = veh.distance;
  $('dealer').value = veh.dealer;
  $('dealer-name').value = veh.dealerName;
  $('dealer-score').value = veh.dealerScore;
  $('listing-query').value = veh.search || vehicleQuery(veh);
  $('winter-set').checked = veh.winterSet;
  $('financing-on').checked = veh.financing;
  closeSearch();
  const rating = ratingFor(veh);
  $('year').value = veh.lookup?.year || '';
  renderLookup(rating?.[0] ?? veh.lookup?.make, rating?.[1] ?? veh.lookup?.model, veh.lookup?.index ?? (veh.lookup ? '' : undefined));
  $('preset').value = '';
}

$('calculator').addEventListener('submit', e => e.preventDefault());
$('calculator').addEventListener('input', e => {
  const id = e.target.id;
  const veh = activeVehicle();
  if (id === 'vehicle-name') {
    veh.name = e.target.value;
    const tabName = document.querySelector(`#tab-${state.active} .tab-name`);
    if (tabName) tabName.textContent = vehicleName(veh);
  } else if (OWNERSHIP_IDS.includes(id)) {
    veh.values[id] = e.target.value;
    if (!veh.manual.includes(id)) veh.manual.push(id);
  } else if (FIELD_IDS.includes(id)) {
    veh.values[id] = e.target.value;
  } else if (id === 'distance') {
    veh.distance = e.target.value;
  } else if (id === 'dealer-name') {
    veh.dealerName = e.target.value;
  } else if (id === 'dealer-score') {
    veh.dealerScore = e.target.value;
  } else if (id === 'tank-size') {
    veh.tank = e.target.value;
  } else if (id === 'listing-query') {
    veh.search = e.target.value.trim() === vehicleQuery(veh) ? '' : e.target.value;
  } else if (id.startsWith('ti-')) {
    renderEstimator();
    return;
  } else if (e.target.dataset.offer) {
    state.offers[Number(e.target.dataset.offer)][e.target.dataset.field] = e.target.value;
    renderFinancing(results()[state.active]);
    return;
  } else {
    return;
  }
  update();
});

// "Use estimate" puts a running cost back on the forecast.
$('cost-rows').addEventListener('click', e => {
  const id = e.target.dataset?.reset;
  if (!id) return;
  const veh = activeVehicle();
  veh.manual = veh.manual.filter(x => x !== id);
  update();
  $(id).focus();
});

// Unticking "Finance this vehicle" treats it as paid in cash and hides the loan fields.
$('financing-on').addEventListener('change', e => {
  activeVehicle().financing = e.target.checked;
  update();
});

// Ticking "Winter tire set" adds the winter line: forecast for a chosen vehicle, an example amount otherwise.
$('winter-set').addEventListener('change', e => {
  const veh = activeVehicle();
  veh.winterSet = e.target.checked;
  veh.manual = veh.manual.filter(id => id !== 'winter');
  veh.values.winter = veh.winterSet ? '32' : '0';
  update();
});

$('dealer').addEventListener('change', e => {
  activeVehicle().dealer = e.target.value;
  update();
});

$('preset').addEventListener('change', e => {
  const name = e.target.value;
  if (!PRESETS[name]) return;
  const veh = activeVehicle();
  FIELD_IDS.forEach(id => { veh.values[id] = String(PRESETS[name][id] ?? (id === 'quote' ? '' : 0)); });
  veh.name = name;
  veh.manual = [];
  veh.lookup = null;
  veh.winterSet = false;
  veh.financing = true;
  veh.distance = DISTANCE_DEFAULT;
  renderTabs();
  renderForm();
  update();
});

function fieldMessage(id) {
  if (id === 'distance') return 'Enter a whole number of kilometres of 0 or more.';
  if (id === 'loanTerm') return 'Enter a whole number of months from 1 to 600.';
  if (id === 'interestRate' || id === 'taxRate') return 'Enter a percentage from 0 to 100.';
  if (id === 'age') return 'Enter an age from 0 to 60 years.';
  return 'Enter an amount of 0 or more.';
}

/* ---------- Shop for financing ---------- */

// One row for the deal's own loan, then an editable row per offer. Built once so typing keeps its focus.
$('fin-rows').innerHTML = `<tr class="fin-deal"><th scope="row">This deal</th><td id="fin-deal-rate"></td><td id="fin-deal-term"></td>
    <td id="fin-pay-deal"></td><td id="fin-int-deal"></td><td></td></tr>` +
  Array.from({ length: OFFER_COUNT }, (_, i) => `<tr>
    <th scope="row"><input type="text" maxlength="30" autocomplete="off" placeholder="Add an offer" aria-label="Lender ${i + 1}" data-offer="${i}" data-field="name"></th>
    <td><input type="number" inputmode="decimal" min="0" max="100" step="0.01" aria-label="Rate for lender ${i + 1}" data-offer="${i}" data-field="rate"></td>
    <td><input type="number" inputmode="numeric" min="1" max="600" step="1" aria-label="Term for lender ${i + 1}" data-offer="${i}" data-field="term"></td>
    <td id="fin-pay-${i}"></td><td id="fin-int-${i}"></td>
    <td><button type="button" class="link-btn" data-use="${i}">Use</button></td>
  </tr>`).join('');

function fillOffers() {
  document.querySelectorAll('#fin-rows input').forEach(input => {
    input.value = state.offers[Number(input.dataset.offer)][input.dataset.field];
  });
}

// An offer's rate and term as numbers, or null while it is blank or out of range.
function offerTerms(offer) {
  const rate = Number(offer.rate), term = Number(offer.term);
  const ok = offer.rate.trim() !== '' && offer.term.trim() !== '' && Number.isFinite(rate) && rate >= 0 && rate <= 100
    && Number.isInteger(term) && term >= 1 && term <= 600;
  return ok ? { rate, term } : null;
}

function renderFinancing(res) {
  const city = CITIES[state.city].name;
  const q = encodeURIComponent;
  $('fin-links').innerHTML = linkRow([
    ['Finder: Alberta car loans', 'https://www.finder.com/ca/car-loans/car-loans-alberta'],
    ['Ratehub: car loans', 'https://www.ratehub.ca/loans/best-car-loans'],
    ['ATB: car loans in Alberta', 'https://www.atb.com/personal/good-advice/credit-and-debt/navigating-car-loans-in-alberta/'],
    [`Credit unions near ${city}`, `https://www.google.com/maps/search/?api=1&query=${q(`credit union ${city} AB`)}`],
    ['Web search', `https://www.google.com/search?q=${q(`car loan rates ${city}`)}`]
  ]);
  const financed = res.r ? res.r.financed : null;
  // Show how the amount is built, so it is clear what the down payment and trade-in take off.
  $('fin-amount').innerHTML = financed === null ? 'Check the highlighted fields' : [
    `${res.v.quote === null ? 'Price' : 'Quote'} ${money0(res.r.base)}`,
    `+ tax ${money0(res.r.tax)}`,
    res.v.downPayment > 0 ? `− down payment ${money0(res.v.downPayment)}` : '',
    res.v.tradeIn > 0 ? `− trade-in ${money0(res.v.tradeIn)}` : '',
    `= <strong>Financing ${money0(financed)}</strong>`
  ].filter(Boolean).map(part => `<span>${part}</span>`).join(' ');
  $('fin-deal-rate').textContent = res.r ? `${plain(res.v.interestRate)}%` : '—';
  $('fin-deal-term').textContent = res.r ? res.v.loanTerm : '—';
  // Each row: the deal's own loan first, then the offers.
  const rows = [{ key: 'deal', terms: res.r ? { rate: res.v.interestRate, term: res.v.loanTerm } : null },
    ...state.offers.map((offer, i) => ({ key: i, terms: offerTerms(offer) }))];
  rows.forEach(row => {
    if (financed === null || !row.terms) return;
    row.payment = loanPayment(financed, row.terms.rate, row.terms.term);
    row.interest = row.payment * row.terms.term - financed;
  });
  const priced = rows.filter(row => row.interest !== undefined);
  const least = priced.length > 1 ? Math.min(...priced.map(row => row.interest)) : null;
  rows.forEach(row => {
    const shown = row.interest !== undefined;
    $(`fin-pay-${row.key}`).textContent = shown ? money0(row.payment) : '—';
    const best = shown && least !== null && row.interest - least < 0.5 && priced.some(other => other.interest - least >= 0.5);
    $(`fin-int-${row.key}`).innerHTML = shown ? money0(row.interest) + (best ? ' <span class="best">✓ least</span>' : '') : '—';
    const use = document.querySelector(`[data-use="${row.key}"]`);
    if (use) use.disabled = !row.terms;
  });
}

// "Use" puts an offer's rate and term into the deal.
$('fin-rows').addEventListener('click', e => {
  const i = e.target.dataset?.use;
  if (i === undefined) return;
  const terms = offerTerms(state.offers[Number(i)]);
  if (!terms) return;
  const veh = activeVehicle();
  veh.values.interestRate = String(terms.rate);
  veh.values.loanTerm = String(terms.term);
  $('interestRate').value = veh.values.interestRate;
  $('loanTerm').value = veh.values.loanTerm;
  update();
});

/* ---------- Trade-in estimator (sample curve) ---------- */

function tradeInEstimate() {
  const priceNew = Number($('ti-new').value), age = Number($('ti-age').value), km = Number($('ti-km').value);
  const condition = Number($('ti-condition').value);
  if (![priceNew, age, km].every(n => Number.isFinite(n) && n >= 0) || !priceNew || age > 60) return null;
  // Each 10,000 km above or below a typical 18,000 km a year moves the value by about 2%.
  const distance = clamp(1 - ((km - 18000 * age) / 10000) * 0.02, 0.7, 1.15);
  const privateSale = priceNew * retention(age) * distance * condition;
  const dealerOffer = privateSale * 0.85;
  const range = n => [Math.round(n * 0.92 / 100) * 100, Math.round(n * 1.08 / 100) * 100];
  return { dealer: range(dealerOffer), privateSale: range(privateSale), mid: Math.round(dealerOffer / 100) * 100 };
}

function renderEstimator() {
  const est = tradeInEstimate();
  $('ti-use').disabled = !est;
  $('ti-use').textContent = est ? `Use ${money0(est.mid)} as my trade-in` : 'Use this as my trade-in';
  $('ti-result').innerHTML = est
    ? `<div><span>Dealer offer</span><strong>${money0(est.dealer[0])} to ${money0(est.dealer[1])}</strong></div>
       <div><span>Private sale</span><strong>${money0(est.privateSale[0])} to ${money0(est.privateSale[1])}</strong></div>`
    : '<p>Enter price, age and odometer</p>';
}

$('ti-use').addEventListener('click', () => {
  const est = tradeInEstimate();
  if (!est) return;
  activeVehicle().values.tradeIn = String(est.mid);
  $('tradeIn').value = est.mid;
  update();
});

/* ---------- Vehicle lookup ---------- */

function populate(select, label, options, value) {
  select.replaceChildren(new Option(label, ''), ...options.map(([name, key]) => new Option(name, key)));
  const listed = value !== undefined && options.some(([, key]) => String(key) === String(value));
  select.value = listed || value === '' ? value : options.length === 1 ? options[0][1] : '';
  select.disabled = !options.length;
}

const uniqueChoices = (rows, column) => [...new Set(rows.map(([, row]) => row[column]))]
  .sort((a, b) => a.localeCompare(b)).map(value => [value, value]);

function renderLookup(make, model, index) {
  const rows = (catalog[$('year').value] || []).map((row, i) => [i, row]);
  populate($('make'), 'Choose a make', uniqueChoices(rows, 0), make);
  const matchingMake = rows.filter(([, row]) => row[0] === $('make').value);
  populate($('model'), 'Choose a model', uniqueChoices(matchingMake, 1), model);
  const configurations = matchingMake.filter(([, row]) => row[1] === $('model').value);
  populate($('configuration'), 'Choose a configuration', configurations.map(([key, row]) => {
    const [, , vehicleClass, powertrain, transmission, fuel, liquid, electric, blended] = row;
    const label = [
      electric && liquid ? 'Plug-in hybrid' : fuels[fuel].name,
      powertrain, transmission, vehicleClass,
      electric && `${electric} kWh/100 km`,
      blended && `${blended} L/100 km while charged`,
      liquid && `${liquid} ${fuels[fuel].unit}/100 km`,
    ].filter(Boolean).join(' · ');
    return [label, key];
  }), index);
}

populate($('year'), 'Choose a year', Object.keys(catalog).reverse().map(year => [year, year]));
// Point the active vehicle at a year, make and model. Whatever still applies is kept, so the forecast
// does not fall back to example numbers: a new year keeps the make, the model and the same engine and
// transmission when that year has them, and a model with several configurations starts on its first.
function chooseVehicle(year, make, model) {
  const veh = activeVehicle();
  const before = ratingFor(veh);
  const yearChanged = year !== (veh.lookup?.year || '');
  $('year').value = year;
  // Model names change between years ("Civic Sedan" was plain "Civic"), so fall back to the same base name.
  const models = [...new Set((catalog[year] || []).filter(row => row[0] === make).map(row => row[1]))];
  if (model && !models.includes(model)) model = models.find(name => listingModel(name) === listingModel(model)) ?? model;
  const same = before && (catalog[year] || []).findIndex(row =>
    row[0] === make && row[1] === model && row[3] === before[3] && row[4] === before[4] && row[5] === before[5]);
  renderLookup(make, model, same >= 0 ? same : undefined);
  if ($('model').value && $('configuration').value === '' && $('configuration').options.length > 1) {
    $('configuration').selectedIndex = 1;
  }
  saveLookup(yearChanged);
}

// Store what the four lookup lists now show.
function saveLookup(yearChanged) {
  const veh = activeVehicle();
  const year = $('year').value;
  const index = $('configuration').value;
  veh.lookup = year ? { year, make: $('make').value, model: $('model').value, index: index === '' ? null : Number(index) } : null;
  veh.search = '';
  if (yearChanged && year) {
    veh.values.age = String(Math.max(0, new Date().getFullYear() - Number(year)));
    $('age').value = veh.values.age;
  }
  const rating = ratingFor(veh);
  if (rating) {
    veh.name = `${year} ${rating[0]} ${rating[1]}`;
    $('vehicle-name').value = veh.name;
    renderTabs();
  }
  update();
}

$('year').addEventListener('change', () => chooseVehicle($('year').value, $('make').value, $('model').value));
$('make').addEventListener('change', () => chooseVehicle($('year').value, $('make').value, undefined));
$('model').addEventListener('change', () => chooseVehicle($('year').value, $('make').value, $('model').value));
$('configuration').addEventListener('change', () => saveLookup(false));

/* ---------- Vehicle search ---------- */

// One entry per year, make and model, newest first. Built on first use.
let vehicleIndex = null;
function searchVehicles(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  if (!vehicleIndex) {
    vehicleIndex = [];
    for (const year of Object.keys(catalog).reverse()) {
      const seen = new Set();
      for (const row of catalog[year]) {
        const key = `${row[0]}|${row[1]}`;
        if (seen.has(key)) continue;
        seen.add(key);
        vehicleIndex.push({ year, make: row[0], model: row[1], text: `${year} ${row[0]} ${row[1]}`.toLowerCase() });
      }
    }
  }
  const found = [];
  for (const entry of vehicleIndex) {
    if (words.every(word => entry.text.includes(word))) {
      found.push(entry);
      if (found.length === 8) break;
    }
  }
  return found;
}

let searchHits = [];
let searchActive = -1;
function renderSearch() {
  const input = $('vehicle-search'), list = $('vehicle-results');
  const open = input.value.trim() !== '';
  list.hidden = !open;
  input.setAttribute('aria-expanded', open);
  input.setAttribute('aria-activedescendant', searchActive >= 0 ? `vehicle-hit-${searchActive}` : '');
  list.innerHTML = !open ? '' : searchHits.length
    ? searchHits.map((hit, i) => `<li role="option" id="vehicle-hit-${i}" data-hit="${i}" aria-selected="${i === searchActive}">${esc(`${hit.year} ${hit.make} ${hit.model}`)}</li>`).join('')
    : '<li class="none">No match</li>';
}
function closeSearch() {
  $('vehicle-search').value = '';
  searchHits = [];
  searchActive = -1;
  renderSearch();
}
function pickHit(i) {
  const hit = searchHits[i];
  if (!hit) return;
  closeSearch();
  chooseVehicle(hit.year, hit.make, hit.model);
}
$('vehicle-search').addEventListener('input', e => {
  searchHits = searchVehicles(e.target.value);
  searchActive = searchHits.length ? 0 : -1;
  renderSearch();
});
$('vehicle-search').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!searchHits.length) return;
    e.preventDefault();
    searchActive = (searchActive + (e.key === 'ArrowDown' ? 1 : searchHits.length - 1)) % searchHits.length;
    renderSearch();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    pickHit(searchActive);
  } else if (e.key === 'Escape') {
    closeSearch();
  }
});
// mousedown, so the choice lands before the box loses focus.
$('vehicle-results').addEventListener('mousedown', e => {
  const item = e.target.closest('[data-hit]');
  if (!item) return;
  e.preventDefault();
  pickHit(Number(item.dataset.hit));
});
$('vehicle-search').addEventListener('blur', closeSearch);

/* ---------- Main update ---------- */

function update() {
  const all = results();
  const res = all[state.active];
  renderFields(res);
  LOAN_IDS.forEach(id => { document.querySelector(`[data-deal="${id}"]`).hidden = res.v.cash; });
  $('financing').hidden = res.v.cash;
  renderTank(res);
  renderListings(res);
  renderFinancing(res);
  renderQuoteCheck(res);
  renderDealer(res);
  renderReceipt(res);
  renderComparison(all);
}

// Validation messages, running-cost values and the label saying where each figure came from.
function renderFields(res) {
  [...DEAL_IDS, 'age', 'distance', ...OWNERSHIP_IDS].forEach(id => {
    const bad = res.invalid.has(id);
    $(id).setAttribute('aria-invalid', bad);
    $(`${id}-error`).textContent = bad ? fieldMessage(id) : '';
  });
  OWNERSHIP_IDS.forEach(id => {
    const source = res.sources[id];
    const manual = source === 'yours';
    const input = $(id);
    if (document.activeElement !== input) {
      input.value = manual || !Number.isFinite(res.v[id]) ? res.veh.values[id] : plain(res.v[id]);
    }
    const tag = $(`${id}-src`);
    tag.textContent = SOURCE_LABELS[source];
    tag.className = `src src-${source}`;
    document.querySelector(`[data-reset="${id}"]`).hidden = !(manual && res.forecast && FORECAST_IDS.includes(id));
  });
  const lookup = res.veh.lookup;
  $('assumptions').textContent = res.forecast
    ? res.forecast.assumptions.join(' · ')
    : lookup && !ratingFor(res.veh)
      ? 'Finish choosing the vehicle for a forecast'
      : '';
  const spec = res.spec;
  $('spec-line').textContent = spec
    ? `Typical for this model: ${specSummary(spec).join(' · ')}`
    : ratingFor(res.veh)
      ? 'No specifications for this vehicle'
      : '';
}

// Catalog model names carry drivetrain and body details ("Civic Sedan", "Pilot 4X4") that listing sites don't use.
const MODEL_DETAILS = /\b(AWD|4X4|4WD|FWD|RWD|2WD|4X2|FFV|xDrive|sDrive|4MATIC|quattro|ALL4|Turbo|Diesel|TDI|TFSI|Bi-Fuel|Sedan|Coupe|Wagon|Hatchback|Convertible|Cabriolet|Roadster|Conv|Cargo|Passenger|DI|[2-5]-Door)(?![\w-])\+?/gi;
function listingModel(model) {
  return model.replace(/\s*\(.*$/, '').replace(/#/g, '').replace(MODEL_DETAILS, '').replace(/\s+/g, ' ').trim() || model;
}
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Search links for the chosen vehicle on listing sites. These open the sites' own search pages;
// the prototype does not load or store any listings itself.
// The search text for the chosen catalog vehicle, such as "2019 Honda Civic"; empty when none is chosen.
function vehicleQuery(veh) {
  const rating = ratingFor(veh);
  return rating ? `${veh.lookup.year} ${rating[0]} ${listingModel(rating[1])}` : '';
}

// Keyword searches work for any text. AutoTrader.ca and Carpages.ca need a make and model in the
// address, so they are offered only when the search is the chosen catalog vehicle.
function listingLinks(veh, cityKey) {
  const city = CITIES[cityKey];
  const query = veh.search.trim() || vehicleQuery(veh);
  if (!query) return [];
  const q = encodeURIComponent;
  const links = [
    ['Kijiji', `https://www.kijiji.ca/b-cars-trucks/${cityKey}/${slug(query)}/k0c174${city.kijiji}`],
    ['Facebook Marketplace', `https://www.facebook.com/marketplace/${cityKey}/search/?query=${q(query)}`],
    ['Web search', `https://www.google.com/search?q=${q(`${query} for sale ${city.name}`)}`]
  ];
  if (!veh.search.trim()) {
    const rating = ratingFor(veh);
    const year = veh.lookup.year;
    const path = `${slug(rating[0])}/${slug(listingModel(rating[1]).replace(/\b(Hybrid|Plug-in)\b/gi, ''))}`;
    links.unshift(['AutoTrader.ca', `https://www.autotrader.ca/cars/${path}/ab/${cityKey}/?yRng=${year}%2C${year}`]);
    links.splice(3, 0, ['Carpages.ca', `https://www.carpages.ca/used-cars/alberta/${cityKey}/${path}/`]);
  }
  return links;
}

// Review and licence searches for a dealership by name, or nearby dealers when no name is typed.
function dealerLinks(name, make, cityKey) {
  const city = CITIES[cityKey].name;
  const q = encodeURIComponent;
  const amvic = ['AMVIC licence check', 'https://www.amvic.org/'];
  if (!name) return [[`${make || 'Car'} dealers near ${city}`, `https://www.google.com/maps/search/?api=1&query=${q(`${make || 'car'} dealership ${city} AB`)}`], amvic];
  return [
    ['Google reviews', `https://www.google.com/maps/search/?api=1&query=${q(`${name} ${city} AB`)}`],
    ['Facebook', `https://www.facebook.com/search/pages/?q=${q(`${name} ${city}`)}`],
    ['DealerRater (web search)', `https://www.google.com/search?q=${q(`${name} ${city} DealerRater reviews`)}`],
    ['BBB', `https://www.bbb.org/search?find_text=${q(name)}&find_loc=${q(`${city}, AB`)}&find_country=CAN`],
    amvic
  ];
}

const linkRow = links => links.map(([site, url]) =>
  `<a class="listing-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(site)} ↗</a>`).join('');

function renderListings(res) {
  const veh = res.veh;
  const input = $('listing-query');
  if (document.activeElement !== input) input.value = veh.search || vehicleQuery(veh);
  $('listing-links').innerHTML = linkRow(listingLinks(veh, state.city)) || '<p class="empty">Type a vehicle, or choose one above</p>';

  const custom = veh.dealer === 'x';
  $('dealer-lookup').hidden = !custom;
  if (!custom) return;
  const badScore = veh.dealerScore.trim() !== '' && res.dealer.score === null;
  $('dealer-score').setAttribute('aria-invalid', badScore);
  $('dealer-score-error').textContent = badScore ? 'Enter a rating from 0 to 5.' : '';
  $('dealer-links').innerHTML = linkRow(dealerLinks(veh.dealerName.trim(), ratingFor(veh)?.[0], state.city));
}

// Typical tank size for a vehicle class, used until the buyer enters the real one.
function typicalTank(vehicleClass) {
  if (/pickup truck: standard/i.test(vehicleClass)) return 100;
  if (/sport utility vehicle: standard/i.test(vehicleClass)) return 80;
  if (/pickup|van/i.test(vehicleClass)) return 75;
  if (/sport utility|special purpose/i.test(vehicleClass)) return 55;
  if (/full-size/i.test(vehicleClass)) return 68;
  if (/mid-size/i.test(vehicleClass)) return 58;
  if (/subcompact|minicompact/i.test(vehicleClass)) return 42;
  if (/compact|station wagon: small/i.test(vehicleClass)) return 48;
  return 55;
}

// What a fill-up costs and how far it goes, from the fuel rating and the tank size.
function renderTank(res) {
  const veh = res.veh;
  const rating = ratingFor(veh);
  const input = $('tank-size'), tag = $('tank-src'), stats = $('tank-stats');
  const fuel = rating && fuels[rating[5]];
  const usesTank = Boolean(rating && rating[6] && fuel.unit === 'L');
  input.disabled = !usesTank;
  $('tank-size-error').textContent = '';
  input.setAttribute('aria-invalid', false);
  if (!usesTank) {
    input.value = '';
    tag.textContent = '';
    tag.className = 'src';
    stats.innerHTML = `<p class="empty">${rating ? 'No fuel tank' : 'Choose a vehicle for tank costs'}</p>`;
    return;
  }
  const typical = typicalTank(rating[2]);
  const raw = veh.tank.trim();
  const n = Number(raw);
  const bad = raw !== '' && !(Number.isFinite(n) && n >= 5 && n <= 300);
  const custom = raw !== '' && !bad;
  const size = custom ? n : typical;
  if (document.activeElement !== input) input.value = raw || typical;
  input.setAttribute('aria-invalid', bad);
  $('tank-size-error').textContent = bad ? 'Enter a tank size from 5 to 300 litres.' : '';
  tag.textContent = SOURCE_LABELS[custom ? 'yours' : 'estimate'];
  tag.className = `src src-${custom ? 'yours' : 'estimate'}`;
  const perTank = size / rating[6] * 100;
  const km = Number(veh.distance);
  const fills = !res.invalid.has('distance') && km > 0 ? km / 12 / perTank : null;
  const stat = (value, label) => `<div><strong>${value}</strong><span>${label}</span></div>`;
  stats.innerHTML = stat(money0(size * fuel.rate), 'full tank')
    + stat(`${Math.round(perTank).toLocaleString('en-CA')} km`, 'per tank')
    + (fills === null ? '' : stat(fills.toFixed(1), 'fill-ups a month'));
}

function specSummary(spec) {
  return [
    spec.hp && `${spec.hp} hp`,
    spec.kg && `${spec.kg.toLocaleString('en-CA')} kg`,
    spec.cylinders && `${spec.cylinders} cylinders`,
    spec.seats && `${spec.seats} seats`,
    spec.accel && `0 to 100 km/h in ${spec.accel} s`,
  ].filter(Boolean);
}

function renderQuoteCheck(res) {
  const el = $('quote-check');
  const { price, quote } = res.v;
  if (res.invalid.has('price') || res.invalid.has('quote')) { el.className = 'check'; el.innerHTML = ''; return; }
  if (quote === null) {
    el.className = 'check check-idle';
    el.innerHTML = '<strong>Quote check · no quote yet</strong>';
    return;
  }
  const gap = quote - price;
  if (gap > 0.005) {
    el.className = 'check check-warn';
    el.innerHTML = `<strong>⚠ Quote is ${money0(gap)} over the advertised price</strong>
      <p>Alberta law: advertised prices include every fee except GST and financing.</p>`;
  } else if (gap < -0.005) {
    el.className = 'check check-good';
    el.innerHTML = `<strong>✓ Quote is ${money0(-gap)} below the advertised price</strong>`;
  } else {
    el.className = 'check check-good';
    el.innerHTML = '<strong>✓ Quote matches the advertised price</strong>';
  }
}

function renderDealer(res) {
  const el = $('dealer-card');
  const d = res.dealer;
  if (!d) {
    el.innerHTML = '<p class="empty">No seller chosen</p>';
    return;
  }
  if (d.custom) {
    el.innerHTML = `<div class="dealer-head">
        <div><h3>${esc(d.name)}</h3><p class="dealer-kind">${esc(d.kind)}</p></div>
        <span class="verdict verdict-${d.verdict || 'mixed'}">${d.verdict ? VERDICTS[d.verdict] : 'No rating yet'}</span>
      </div>
      ${d.score === null ? '' : `<div class="dealer-score"><div class="score"><strong>${d.score.toFixed(1)}</strong><span>out of 5</span></div>
        <div class="score-detail"><p>Rating entered by you</p></div></div>`}`;
    return;
  }
  if (d.isPrivate) {
    el.innerHTML = `<div class="dealer-head">
        <div><h3>${esc(d.name)}</h3><p class="dealer-kind">${esc(d.kind)}</p></div>
        <span class="verdict verdict-mixed">No track record</span>
      </div>
      <p class="dealer-line">No reviews · no dealer licence · no all-in pricing rule</p>
      <div class="dealer-lists"><div><h4>Before you buy</h4><ul>
        <li>Independent inspection</li>
        <li>Lien search and history report</li>
        <li>Usually no GST</li>
      </ul></div></div>`;
    return;
  }
  const sources = d.sources.map(([site, score, count]) => `<div class="source-row">
      <span>${esc(site)}</span>
      <span class="meter" aria-hidden="true"><i style="width:${(score / 5) * 100}%"></i></span>
      <strong>${score.toFixed(1)}</strong><small>${count.toLocaleString('en-CA')} reviews</small>
    </div>`).join('');
  const list = items => items.map(t => `<li>${esc(t)}</li>`).join('');
  el.innerHTML = `<div class="dealer-head">
      <div><h3>${esc(d.name)}</h3><p class="dealer-kind">${esc(d.kind)} · AMVIC licence active</p></div>
      <span class="verdict verdict-${d.verdict}">${VERDICTS[d.verdict]}</span>
    </div>
    <div class="dealer-score">
      <div class="score"><strong>${d.score.toFixed(1)}</strong><span>out of 5</span></div>
      <div class="score-detail">
        <p>${d.reviews.toLocaleString('en-CA')} reviews from ${d.sources.length} sites</p>
        ${sources}
      </div>
    </div>
    <p class="dealer-line"><strong>${d.priceMatch}%</strong> paid the advertised price</p>
    <div class="dealer-lists">
      <div><h4>What reviewers praise</h4><ul>${list(d.praise)}</ul></div>
      <div><h4>What to watch for</h4><ul>${list(d.watch)}</ul></div>
    </div>
    <p class="sample-flag">Sample data · fictional dealer</p>`;
}

/* ---------- The receipt (active vehicle) ---------- */

function renderReceipt(res) {
  $('receipt-title').textContent = res.name;
  const body = $('receipt-body');
  const bar = $('mobile-total');
  if (!res.r) {
    body.innerHTML = `<p class="receipt-msg">${res.invalid.size
      ? 'Check the highlighted fields.'
      : 'Enter smaller values.'}</p>`;
    $('sr-status').textContent = '';
    bar.textContent = `${res.name}: check the highlighted fields`;
    return;
  }
  const { r, p, v, M } = res;
  const H = span(M);
  const k = perYear() ? 12 / M : 1; // scales period totals to the view being shown
  const line = (label, value, cls = '') => `<div class="r-line ${cls}"><span>${label}</span><strong>${value}</strong></div>`;
  const addOns = r.addOns > 0.005 ? line('Dealer add-ons ⚠', money0(r.addOns * k), 'r-flag')
    : r.addOns < -0.005 ? line('Dealer discount', `−${money0(-r.addOns * k)}`)
    : line('Dealer add-ons', money0(0));
  const perMonth = p.real / M;
  body.innerHTML = `
    ${line('Sticker price', money0(v.price), 'r-muted')}
    <p class="r-aside">the number buyers compare</p>
    <hr>
    <p class="r-head">What it really costs ${perYear() ? 'per year' : `over ${H}`}</p>
    ${perYear() ? `<p class="r-aside">average over ${H}</p>` : ''}
    ${line('Value it loses', money0(p.depreciation * k))}
    ${addOns}
    ${line('GST / sales tax', money0(r.tax * k))}
    ${line('Financing interest', money0(p.interestPaid * k))}
    ${CATEGORIES.slice(1).map(c => line(c.label, money0(c.get(v, r) * M * k))).join('')}
    <hr class="double">
    ${line(perYear() ? 'REAL COST PER YEAR' : 'TOTAL REAL COST', money0(res.shown), 'r-total')}
    <p class="r-callout"><strong>${money0(perMonth)} a month</strong>${r.payment > 0
      ? ` · loan payment alone ${money0(r.payment)}`
      : v.cash ? ' · paid in cash' : ''}</p>
    <hr>
    ${line('Paid up front', money0(r.upfront))}
    ${line('Out of pocket each month', money0(r.total))}
    ${v.cash ? '' : line(`Still owed after ${H}`, money0(p.owed), p.owed > 0.5 ? 'r-flag' : '')}
    ${line('Vehicle then worth about', money0(p.resale))}
    ${res.dealer ? line('Sold by', esc(res.dealer.name) + (res.dealer.score ? ` · ${res.dealer.score.toFixed(1)}/5` : '')) : ''}`;
  const figure = `${money0(res.shown)} ${perYear() ? 'a year' : `over ${H}`}`;
  $('sr-status').textContent = `${res.name}: real cost ${figure}, about ${money0(perMonth)} a month.`;
  bar.innerHTML = `<span>${esc(res.name)}</span><strong>${figure}</strong><em>See receipt</em>`;
}

/* ---------- Comparison: verdict, tiles, charts, table ---------- */

function renderComparison(all) {
  const valid = all.filter(x => x.r);
  $('horizon-value').textContent = years(state.horizon);
  renderInsight(all, valid);
  renderTiles(all, valid);
  renderBarChart(valid);
  renderLineChart(valid);
  renderTable(all, valid);
}

function lowest(list, key) {
  if (list.length < 2) return null;
  return list.reduce((best, x) => (key(x) < key(best) ? x : best), list[0]);
}

function renderInsight(all, valid) {
  const el = $('insight');
  const points = [];
  if (all.length < 2) {
    el.textContent = 'Add a vehicle to compare';
  } else if (valid.length < 2) {
    el.textContent = 'Check the highlighted fields';
  } else {
    const byReal = [...valid].sort((a, b) => a.shown - b.shown);
    const cheap = byReal[0], dear = byReal[byReal.length - 1];
    const gap = dear.shown - cheap.shown;
    el.innerHTML = gap < 1
      ? `About the same real cost ${viewPhrase()}`
      : valid.length > 2
        ? `${esc(cheap.name)} costs the least ${viewPhrase()}`
        : `${esc(cheap.name)} costs <b>${money0(gap)}</b> less ${viewPhrase()}`;
    const byMonth = [...valid].sort((a, b) => a.r.total - b.r.total);
    if (gap >= 1 && byMonth[0] !== cheap) {
      points.push(`Lowest monthly cost: ${byMonth[0].name}`);
    }
    const cs = cheap.dealer?.score, ds = dear.dealer?.score;
    if (gap >= 1 && cs && ds && Math.abs(cs - ds) >= 0.3) {
      points.push(`Better-rated dealer: ${(cs > ds ? cheap : dear).name} (${Math.max(cs, ds).toFixed(1)} vs ${Math.min(cs, ds).toFixed(1)})`);
    }
  }
  $('insight-points').innerHTML = points.map(t => `<li>${esc(t)}</li>`).join('');
}

function renderTiles(all, valid) {
  const best = lowest(valid, x => x.shown);
  $('tiles').innerHTML = all.map(x => {
    let sub;
    const chips = [];
    if (!x.r) sub = 'Check the highlighted fields';
    else {
      if (!best) sub = `${money0(x.p.real / x.M)} a month, all in`;
      else if (Math.abs(x.shown - best.shown) < 1) sub = valid.every(y => Math.abs(y.shown - best.shown) < 1) ? 'Same real cost as the others' : '✓ Lowest real cost';
      else sub = `+${money0(x.shown - best.shown)} vs ${esc(best.name)}`;
      chips.push(`${money0(x.r.total)}/mo out of pocket`);
      if (x.v.cash) chips.push('Paid in cash');
      if (x.dealer) chips.push(x.dealer.score ? `Dealer ${x.dealer.score.toFixed(1)}/5 · ${VERDICTS[x.dealer.verdict]}` : x.dealer.isPrivate ? 'Private seller · no track record' : 'Dealer · no rating yet');
      if (x.r.addOns > 0.005) chips.push(`⚠ Quote ${money0(x.r.addOns)} over ad`);
      if (x.p.owed > 0.5) chips.push(`⚠ ${money0(x.p.owed)} still owed`);
      if (x.share !== null) chips.push(`${x.share > BUDGET_SHARE ? '⚠ ' : ''}${Math.round(x.share * 100)}% of take-home pay`);
    }
    return `<button type="button" class="tile${x.index === state.active ? ' is-active' : ''}${sub === '✓ Lowest real cost' ? ' is-best' : ''}" data-index="${x.index}" aria-label="Edit ${esc(x.name)}">
      <span class="tile-name"><span class="swatch" style="background:${x.color}"></span>${esc(x.name)}</span>
      <span class="tile-value">${x.r ? money0(x.shown) : '—'}<small> real cost ${perYear() ? 'per year' : x.r ? `over ${span(x.M)}` : ''}</small></span>
      <span class="tile-sub">${sub}</span>
      <span class="chips">${chips.map(c => `<span class="chip${c.startsWith('⚠') ? ' chip-warn' : ''}">${esc(c)}</span>`).join('')}</span>
    </button>`;
  }).join('');
}
$('tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (!tile) return;
  selectVehicle(Number(tile.dataset.index));
  $('tabs').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// "Nice" axis step: 1, 2, 2.5 or 5 times a power of ten.
function niceStep(range, count) {
  const raw = range / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}
function ticksFor(max, count) {
  if (!(max > 0)) return [0, 100];
  const step = niceStep(max, count);
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let t = 0; t <= top + step / 2; t += step) ticks.push(t);
  return ticks;
}
const tickLabel = (t, max) => (max >= 10000 ? moneyCompact(t) : money0(t));

function renderBarChart(valid) {
  $('bar-legend').innerHTML = CATEGORIES.map(c => `<li><i class="key" style="background:${c.color}"></i>${c.label}</li>`).join('');
  const el = $('bar-chart');
  if (!valid.length) { el.innerHTML = '<p class="empty">No valid vehicles to chart yet.</p>'; return; }
  const ticks = ticksFor(Math.max(...valid.map(x => x.r.total)), 4);
  const top = ticks[ticks.length - 1];
  const pct = n => (n / top) * 100;
  const grid = ticks.map(t => `<span class="gridline" style="left:${pct(t)}%"></span>`).join('');
  const rows = valid.map(x => {
    let left = 0;
    const segs = CATEGORIES.map((c, ci) => {
      const value = c.get(x.v, x.r);
      const seg = { c, ci, value, left };
      left += value;
      return seg;
    }).filter(s => s.value > 0).map((s, i) => {
      const share = x.r.total ? Math.round((s.value / x.r.total) * 100) : 0;
      const tip = `<strong>${esc(x.name)}</strong><br><i class="key" style="background:${s.c.color}"></i>${s.c.label}: ${money(s.value)} (${share}%)`;
      // 2px surface gap between touching segments, taken from the left edge of every segment after the first.
      return `<span class="seg" tabindex="0" role="img" aria-label="${esc(x.name)}, ${s.c.label}: ${money(s.value)}, ${share}%" data-tip="${esc(tip)}"
        style="left:calc(${pct(s.left)}% + ${i ? 2 : 0}px);width:calc(${pct(s.value)}% - ${i ? 2 : 0}px);background:${s.c.color}"></span>`;
    }).join('');
    return `<div class="bar-row">
      <span class="bar-label"><span class="swatch" style="background:${x.color}"></span>${esc(x.name)}</span>
      <div class="bar-track">${grid}<div class="bar" style="width:${pct(x.r.total)}%">${segs}</div></div>
      <span class="bar-total">${money0(x.r.total)}</span>
    </div>`;
  }).join('');
  const axis = `<div class="bar-row axis-row"><span class="bar-label"></span><div class="bar-axis">${ticks.map(t => `<span style="left:${pct(t)}%">${tickLabel(t, top)}</span>`).join('')}</div><span class="bar-total"></span></div>`;
  el.innerHTML = rows + axis;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
let lineModel = null; // kept for the hover layer

function renderLineChart(valid) {
  const el = $('line-chart');
  // Each line starts at what is paid on day one, so the legend says how much that is.
  $('line-legend').innerHTML = valid.map(x =>
    `<li><i class="line-key" style="background:${x.color}"></i>${esc(x.name)} <span class="start">starts at ${money0(x.r.upfront)} ${x.v.cash ? 'paid in cash' : 'down'}</span></li>`).join('');
  if (!valid.length) { el.innerHTML = '<p class="empty">No valid vehicles to chart yet.</p>'; lineModel = null; return; }

  const W = Math.max(280, el.clientWidth || 600);
  const narrow = W < 520;
  // Over the loan term, the chart runs to the longest loan so every line shows its payoff.
  const terms = valid.filter(v => !v.v.cash).map(v => v.v.loanTerm);
  const M = state.view === 'term' && terms.length ? Math.max(...terms) : state.horizon * 12;
  const end = v => cumulative(v.v, v.r, M);
  const m = { top: 14, right: narrow ? 14 : 150, bottom: 30, left: 58 };
  const H = narrow ? 240 : 300;
  const pw = W - m.left - m.right, ph = H - m.top - m.bottom;
  const ticks = ticksFor(Math.max(...valid.map(end)), 4);
  const top = ticks[ticks.length - 1];
  const x = mo => m.left + (mo / M) * pw;
  const y = val => m.top + ph - (val / top) * ph;

  let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Cash paid out over ${span(M)} for ${valid.map(v => esc(v.name)).join(', ')}. Values are listed in the full comparison table.">`;
  ticks.forEach(t => {
    svg += `<line class="${t === 0 ? 'baseline' : 'grid'}" x1="${m.left}" x2="${m.left + pw}" y1="${y(t)}" y2="${y(t)}"/>`;
    svg += `<text class="tick" x="${m.left - 8}" y="${y(t) + 4}" text-anchor="end">${tickLabel(t, top)}</text>`;
  });
  const yStep = Math.max(1, Math.ceil(M / 12 / (narrow ? 5 : 10)));
  for (let yr = 0; yr * 12 <= M; yr += yStep) {
    svg += `<text class="tick" x="${x(yr * 12)}" y="${H - 8}" text-anchor="${yr === 0 ? 'start' : yr * 12 === M ? 'end' : 'middle'}">${yr === 0 ? 'Today' : `Yr ${yr}`}</text>`;
  }
  // Lines are piecewise linear: steeper while the loan runs, flatter after it is paid off.
  valid.forEach(v => {
    const pts = [0];
    if (v.v.loanTerm < M) pts.push(v.v.loanTerm);
    pts.push(M);
    const d = pts.map((mo, i) => `${i ? 'L' : 'M'}${x(mo).toFixed(1)},${y(cumulative(v.v, v.r, mo)).toFixed(1)}`).join('');
    svg += `<path class="series" d="${d}" stroke="${v.color}"/>`;
  });
  valid.forEach(v => {
    svg += `<circle class="end-dot" cx="${x(0)}" cy="${y(v.r.upfront)}" r="4" fill="${v.color}"/>`;
    svg += `<circle class="end-dot" cx="${x(M)}" cy="${y(end(v))}" r="4" fill="${v.color}"/>`;
  });
  // Direct end labels only when they have room and don't collide; otherwise legend + tooltip carry identity.
  if (!narrow) {
    const ys = valid.map(v => y(end(v))).sort((a, b) => a - b);
    const collide = ys.some((yy, i) => i && yy - ys[i - 1] < 30);
    if (!collide) {
      valid.forEach(v => {
        const name = v.name.length > 18 ? `${v.name.slice(0, 17)}…` : v.name;
        svg += `<text class="end-label" x="${x(M) + 10}" y="${y(end(v)) - 2}">${esc(name)}</text>`;
        svg += `<text class="end-value" x="${x(M) + 10}" y="${y(end(v)) + 13}">${money0(end(v))}</text>`;
      });
    }
  }
  svg += `<line class="crosshair" id="crosshair" x1="0" x2="0" y1="${m.top}" y2="${m.top + ph}" visibility="hidden"/>`;
  svg += `<g id="hover-dots"></g>`;
  svg += `<rect class="hit" x="${m.left}" y="${m.top}" width="${pw}" height="${ph}"/>`;
  svg += '</svg>';
  el.innerHTML = svg;
  lineModel = { valid, M, m, pw, x, y };
}

// Crosshair + tooltip for the line chart.
$('line-chart').addEventListener('pointermove', e => {
  if (!lineModel || !e.target.classList.contains('hit')) return;
  const svg = $('line-chart').querySelector('svg');
  const rect = svg.getBoundingClientRect();
  const scale = svg.viewBox.baseVal.width / rect.width;
  const px = (e.clientX - rect.left) * scale;
  const { valid, M, m, pw, x, y } = lineModel;
  const mo = Math.round(Math.min(Math.max((px - m.left) / pw, 0), 1) * M);
  const cross = $('crosshair');
  cross.setAttribute('x1', x(mo));
  cross.setAttribute('x2', x(mo));
  cross.setAttribute('visibility', 'visible');
  const rows = valid.map(v => ({ v, val: cumulative(v.v, v.r, mo) })).sort((a, b) => b.val - a.val);
  $('hover-dots').innerHTML = rows.map(({ v, val }) => `<circle class="end-dot" cx="${x(mo)}" cy="${y(val)}" r="4" fill="${v.color}"/>`).join('');
  const yr = Math.floor(mo / 12), rem = mo % 12;
  const when = mo === 0 ? 'Today' : `After ${yr ? years(yr) : ''}${yr && rem ? ', ' : ''}${rem ? `${rem} month${rem === 1 ? '' : 's'}` : ''}`;
  const html = `<strong>${when}</strong>` + rows.map(({ v, val }) =>
    `<br><i class="key" style="background:${v.color}"></i>${esc(v.name)}: ${money0(val)}${mo >= v.v.loanTerm && v.r.payment > 0 ? ' <span class="muted">(loan paid off)</span>' : ''}`).join('');
  showTip(html, e.clientX, e.clientY);
});
$('line-chart').addEventListener('pointerleave', () => {
  const cross = $('crosshair');
  if (cross) cross.setAttribute('visibility', 'hidden');
  const dots = $('hover-dots');
  if (dots) dots.innerHTML = '';
  hideTip();
});

// Tooltips for bar segments (mouse, touch and keyboard focus).
const barChart = $('bar-chart');
barChart.addEventListener('pointermove', e => {
  const seg = e.target.closest('.seg');
  if (seg) showTip(seg.dataset.tip, e.clientX, e.clientY); else hideTip();
});
barChart.addEventListener('pointerleave', hideTip);
barChart.addEventListener('focusin', e => {
  const seg = e.target.closest('.seg');
  if (!seg) return;
  const r = seg.getBoundingClientRect();
  showTip(seg.dataset.tip, r.left + r.width / 2, r.top);
});
barChart.addEventListener('focusout', hideTip);

function showTip(html, cx, cy) {
  const tip = $('tooltip');
  tip.innerHTML = html;
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = cx + 14, top = cy - h - 12;
  if (left + w > window.innerWidth - 8) left = cx - w - 14;
  if (left < 8) left = 8;
  if (top < 8) top = cy + 18;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}
function hideTip() { $('tooltip').hidden = true; }

function renderTable(all, valid) {
  const H = state.view === 'term' ? 'the loan term' : years(state.horizon);
  const cell = (x, fn) => (x.r ? fn(x) : '—');
  const dealerCell = x => (!x.dealer ? 'Not chosen' : x.dealer.score ? `${x.dealer.score.toFixed(1)}/5 · ${VERDICTS[x.dealer.verdict]}` : x.dealer.isPrivate ? 'Private seller' : 'No rating yet');
  const metrics = [
    { label: 'Advertised price', fn: x => money0(x.v.price), field: 'price' },
    { label: "Dealer's quote", fn: x => (x.v.quote === null ? 'Not quoted yet' : money0(x.v.quote) + (x.r.addOns > 0.005 ? ` <span class="warn">⚠ +${money0(x.r.addOns)}</span>` : '')) },
    { label: 'Dealer reputation', fn: dealerCell, always: true },
    { label: 'Amount financed', fn: x => money0(x.r.financed) },
    { label: 'Paid up front', fn: x => money0(x.r.upfront) },
    { label: 'Loan term', fn: x => (x.v.cash ? 'No loan' : `${x.v.loanTerm} months`), field: 'loanTerm' },
    { label: 'Monthly loan payment', fn: x => money(x.r.payment) },
    { label: 'Monthly running costs', fn: x => money(x.r.running), key: x => x.r.running },
    { label: 'Out of pocket each month', fn: x => money(x.r.total), key: x => x.r.total, strong: true },
    ...(valid.some(x => x.share !== null) ? [{ label: 'Share of take-home pay', fn: x => `${Math.round(x.share * 100)}%${x.share > BUDGET_SHARE ? ' <span class="warn">⚠ high</span>' : ''}` }] : []),
    { label: 'Interest over the full loan', fn: x => money0(x.r.interest), key: x => x.r.interest },
    { label: `Cash paid out over ${H}`, fn: x => money0(x.p.cash), key: x => x.p.cash },
    { label: `Still owed after ${H}`, fn: x => money0(x.p.owed) },
    { label: `Vehicle worth after ${H}`, fn: x => money0(x.p.resale) },
    { label: perYear() ? 'Real cost per year' : `Real cost over ${H}`, fn: x => money0(x.shown), key: x => x.shown, strong: true },
    ...(all.some(x => x.spec) ? [
      { group: 'What you get for it' },
      { label: 'Power', fn: x => (x.spec?.hp ? `${x.spec.hp} hp` : '—'), always: true },
      { label: '0 to 100 km/h', fn: x => (x.spec?.accel ? `${x.spec.accel} s` : '—'), always: true },
      { label: 'Seats', fn: x => x.spec?.seats || '—', always: true },
      { label: 'Curb weight', fn: x => (x.spec?.kg ? `${x.spec.kg.toLocaleString('en-CA')} kg` : '—'), always: true }
    ].filter(mt => mt.group || all.some(x => mt.fn(x) !== '—')) : [])
  ];
  const head = `<thead><tr><th scope="col"><span class="sr-only">Metric</span></th>${all.map(x =>
    `<th scope="col"><span class="swatch" style="background:${x.color}"></span>${esc(x.name)}</th>`).join('')}</tr></thead>`;
  const body = metrics.map(mt => {
    if (mt.group) return `<tr class="group"><th scope="rowgroup" colspan="${all.length + 1}">${mt.group}</th></tr>`;
    const best = mt.key ? lowest(valid, mt.key) : null;
    // Only flag a winner when there is a real difference.
    const tie = best && valid.every(x => Math.abs(mt.key(x) - mt.key(best)) < 0.005);
    return `<tr${mt.strong ? ' class="strong"' : ''}><th scope="row">${mt.label}</th>${all.map(x => {
      const val = mt.always ? mt.fn(x) : mt.field ? (x.invalid.has(mt.field) ? '—' : mt.fn(x)) : cell(x, mt.fn);
      const flag = best && !tie && x.r && Math.abs(mt.key(x) - mt.key(best)) < 0.005 ? ' <span class="best">✓ lowest</span>' : '';
      return `<td>${val}${flag}</td>`;
    }).join('')}</tr>`;
  }).join('');
  $('compare-table').innerHTML = head + `<tbody>${body}</tbody>`;
}

// The cost view and the ownership period each have a control on the receipt and one beside the comparison.
function applyView() {
  document.querySelectorAll('.view-select').forEach(el => { el.value = state.view; });
  document.querySelectorAll('.years-wrap').forEach(el => { el.hidden = state.view === 'term'; });
  $('horizon').value = state.horizon;
  $('years').value = state.horizon;
}
document.querySelectorAll('.view-select').forEach(el => el.addEventListener('change', e => {
  state.view = e.target.value;
  applyView();
  update();
}));
$('years').addEventListener('input', e => {
  const n = Number(e.target.value);
  if (!Number.isInteger(n) || n < 1 || n > 10) return;
  state.horizon = n;
  $('horizon').value = n;
  update();
});
$('years').addEventListener('blur', e => { e.target.value = state.horizon; });
document.querySelectorAll('.city-select').forEach(el => el.addEventListener('change', e => {
  state.city = e.target.value;
  document.querySelectorAll('.city-select').forEach(other => { other.value = state.city; });
  update();
}));

$('horizon').addEventListener('input', e => {
  state.horizon = Number(e.target.value);
  $('years').value = state.horizon;
  update();
});

$('income').addEventListener('input', e => {
  state.income = e.target.value;
  update();
});

/* ---------- Share link (state in the URL hash) ---------- */

function encodeState() {
  const data = {
    a: state.active,
    h: state.horizon,
    vw: state.view,
    c: state.city,
    o: state.offers.map(offer => [offer.name, offer.rate, offer.term]),
    i: state.income,
    v: state.vehicles.map(veh => ({ s: veh.slot, n: veh.name, f: veh.values, m: veh.manual, l: veh.lookup, d: veh.distance, dl: veh.dealer, dn: veh.dealerName, ds: veh.dealerScore, q: veh.search, w: veh.winterSet ? 1 : 0, t: veh.tank, fi: veh.financing ? 1 : 0 }))
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Share links store a row position in the catalog. If the catalog has changed since the link was made,
// fall back to the first row with the same make and model.
function restoreLookup(l) {
  if (!l || !Object.hasOwn(catalog, l.year)) return null;
  const year = String(l.year), make = String(l.make || ''), model = String(l.model || '');
  let index = Number.isInteger(l.index) ? l.index : null;
  if (index !== null) {
    const row = catalog[year][index];
    if (!row || row[0] !== make || row[1] !== model) {
      const found = catalog[year].findIndex(r => r[0] === make && r[1] === model);
      index = found === -1 ? null : found;
    }
  }
  return { year, make, model, index };
}

function loadFromHash() {
  const match = location.hash.match(/^#s=([A-Za-z0-9_-]+)$/);
  if (!match) return null;
  try {
    const bin = atob(match[1].replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    const seen = new Set();
    const vehicles = (data.v || []).slice(0, MAX_VEHICLES).filter(v => {
      const legacy = Array.isArray(v.f) && v.f.length === LEGACY_FIELD_IDS.length;
      const ok = [0, 1, 2].includes(v.s) && !seen.has(v.s) && (legacy || (v.f && typeof v.f === 'object' && !Array.isArray(v.f)));
      if (ok) seen.add(v.s);
      return ok;
    }).map(v => {
      const saved = Array.isArray(v.f) ? Object.fromEntries(LEGACY_FIELD_IDS.map((id, i) => [id, v.f[i]])) : v.f;
      const lookup = restoreLookup(v.l);
      const values = {};
      FIELD_IDS.forEach(id => {
        const fallback = id === 'quote' ? '' : id === 'age' && lookup ? Math.max(0, new Date().getFullYear() - Number(lookup.year)) : 0;
        values[id] = String(saved[id] ?? fallback).slice(0, 20);
      });
      return {
        slot: v.s,
        name: String(v.n || '').slice(0, 40),
        values,
        manual: Array.isArray(v.m) ? v.m.filter(id => OWNERSHIP_IDS.includes(id)) : [],
        lookup,
        distance: String(v.d ?? DISTANCE_DEFAULT).slice(0, 20),
        dealer: v.dl === 'x' || Object.hasOwn(DEALERS, v.dl) ? v.dl : '',
        dealerName: String(v.dn ?? '').slice(0, 60),
        dealerScore: String(v.ds ?? '').slice(0, 6),
        search: String(v.q ?? '').slice(0, 80),
        winterSet: v.w === 1,
        financing: v.fi !== 0,
        tank: String(v.t ?? '').slice(0, 6)
      };
    });
    if (!vehicles.length) return null;
    const horizon = Math.min(10, Math.max(1, Math.round(Number(data.h)) || 5));
    const active = Math.min(vehicles.length - 1, Math.max(0, Math.round(Number(data.a)) || 0));
    const view = ['year', 'term', 'custom'].includes(data.vw) ? data.vw : 'year';
    const city = Object.hasOwn(CITIES, data.c) ? data.c : 'calgary';
    const offers = Array.isArray(data.o)
      ? Array.from({ length: OFFER_COUNT }, (_, i) => {
        const [name, rate, term] = Array.isArray(data.o[i]) ? data.o[i] : [];
        return { name: String(name ?? '').slice(0, 30), rate: String(rate ?? '').slice(0, 8), term: String(term ?? '').slice(0, 4) };
      })
      : defaultOffers();
    return { active, horizon, view, city, offers, income: String(data.i ?? '').slice(0, 20), vehicles };
  } catch {
    return null;
  }
}

// A share link is read once and then taken out of the address bar, so a refresh or a return visit
// starts clean and nothing the buyer types is kept in the address or the browser history.
function clearHash() {
  if (location.hash) history.replaceState(null, '', `${location.pathname}${location.search}`);
}

$('share').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}${location.search}#s=${encodeState()}`;
  const btn = $('share');
  try {
    await navigator.clipboard.writeText(url);
    btn.textContent = '✓ Link copied';
  } catch {
    window.prompt('Copy this link to share your comparison:', url);
  }
  setTimeout(() => { btn.textContent = 'Copy share link'; }, 2000);
});

function start() {
  applyView();
  document.querySelectorAll('.city-select').forEach(el => { el.value = state.city; });
  $('income').value = state.income;
  fillOffers();
  renderEstimator();
  selectVehicle(state.active);
}

$('reset').addEventListener('click', () => {
  state = defaultState();
  clearHash();
  start();
});

window.addEventListener('hashchange', () => {
  const loaded = loadFromHash();
  if (!loaded) return;
  state = loaded;
  clearHash();
  start();
});

/* ---------- Responsive re-render ---------- */

let lastWidth = 0;
new ResizeObserver(entries => {
  const w = Math.round(entries[0].contentRect.width);
  if (w !== lastWidth) {
    lastWidth = w;
    renderLineChart(results().filter(x => x.r));
  }
}).observe($('line-chart'));

/* ---------- Start ---------- */

start();
