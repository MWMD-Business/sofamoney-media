// Sofa Money web app (2026 redesign). Plain JS, no build step. All rules live on the server; this file only shows things.
'use strict';
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// countries people can pick: [code, name, flag, currency]; most common for Sofa Money first
const COUNTRY_LIST = [['IE', 'Ireland', '🇮🇪', 'EUR'], ['GB', 'United Kingdom', '🇬🇧', 'GBP'], ['US', 'United States', '🇺🇸', 'USD'], ['CA', 'Canada', '🇨🇦', 'CAD'], ['SA', 'Saudi Arabia', '🇸🇦', 'SAR'],
  ['DE', 'Germany', '🇩🇪', 'EUR'], ['FR', 'France', '🇫🇷', 'EUR'], ['ES', 'Spain', '🇪🇸', 'EUR'], ['IT', 'Italy', '🇮🇹', 'EUR'], ['NL', 'Netherlands', '🇳🇱', 'EUR'],
  ['BE', 'Belgium', '🇧🇪', 'EUR'], ['AT', 'Austria', '🇦🇹', 'EUR'], ['PT', 'Portugal', '🇵🇹', 'EUR'], ['FI', 'Finland', '🇫🇮', 'EUR'], ['EU', 'Another euro country', '🇪🇺', 'EUR']];
const country = () => COUNTRY_LIST.find(c => c[0] === S.me?.prefs?.country) || COUNTRY_LIST[0];
// each currency has its own coin mascot: [name, symbol on his face]
const MASCOTS = { EUR: ['King Eddie', '€'], GBP: ['Pound Percy', '£'], USD: ['Dollar Danny', '$'], CAD: ['Captain Loonie', '$'], SAR: ['Riyal Rayan', 'ر.س'] };
const mascot = () => MASCOTS[CUR()] || MASCOTS.EUR;
const CUR = () => country()[3];
const fmtCache = {};
const moneyFmt = dp => (fmtCache[CUR() + dp] ||= new Intl.NumberFormat('en-IE', { style: 'currency', currency: CUR(), currencyDisplay: 'narrowSymbol', minimumFractionDigits: dp, maximumFractionDigits: dp }));
const curSym = () => moneyFmt(0).formatToParts(0).find(x => x.type === 'currency').value;
const eur = (n, dp = 0) => moneyFmt(dp).format(+n || 0);
const eurc = n => eur(n, Math.round(+n * 100) % 100 ? 2 : 0);   // cents only when there are some
const num = n => Math.round(n).toLocaleString('en-IE');
const ic = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const app = $('#app');
const S = { token: null, me: null, cfg: {}, view: null, boardTab: 'week', timer: null, shown: {}, stuff: { q: '', cat: 'All', status: 'all' }, scanMode: 'room' };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
const native = !!window.Capacitor;   // inside the store app, paid upgrades must go through the store, not the web
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const VERSION = '2.0.0';
const aiOn = () => S.cfg.ai !== false;

const CAT_IC = { Electronics: 'tv', Gaming: 'gamepad-2', Furniture: 'armchair', 'Home & decor': 'lamp', Kitchen: 'utensils', Fashion: 'shirt', 'Books & media': 'book-open',
  'Toys & collectibles': 'puzzle', 'Sports & outdoors': 'bike', 'Tools & DIY': 'wrench', Music: 'guitar', Other: 'package' };
const SUB_IC = { Streaming: 'tv', Music: 'music', Gaming: 'gamepad-2', 'Software & apps': 'app-window', Fitness: 'dumbbell', 'News & magazines': 'newspaper', 'Food & delivery': 'utensils',
  Shopping: 'shopping-bag', 'Phone & internet': 'wifi', Insurance: 'shield', Other: 'credit-card' };
const ACH_IC = { scan: 'scan', room: 'armchair', box: 'package', coins: 'coins', scissors: 'scissors', piggy: 'piggy-bank', flag: 'flag', tag: 'tag', flame: 'flame', calendar: 'calendar-check' };
const ACT_IC = { room: 'armchair', item: 'package', sold: 'tag', scan: 'scan', sub: 'credit-card', cancel: 'scissors', goal: 'flag', save: 'piggy-bank', withdraw: 'piggy-bank', 'goal-done': 'party-popper', sale: 'receipt' };
const GAIN = ['cancel', 'sold', 'goal-done'];   // activity amounts shown in green: money gained or saved
const MIS_IC = { scan: 'scan', list: 'sparkles', sell: 'tag', subs: 'credit-card', goal: 'piggy-bank' };
const CYCLE = { week: 'a week', month: 'a month', year: 'a year' };
const PER = { week: 52, month: 12, year: 1 };
const SELL_AT = { vinted: ['Vinted', 'https://www.vinted.ie/items/new'], facebook: ['Facebook Marketplace', 'https://www.facebook.com/marketplace/create/item'], ebaycopy: ['eBay', 'https://www.ebay.com/sl/sell'] };
// each country's own eBay and Vinted sites (no Vinted in the US, Canada or Saudi Arabia)
const EBAY_SITE = { GB: 'ebay.co.uk', US: 'ebay.com', CA: 'ebay.ca', DE: 'ebay.de', FR: 'ebay.fr', ES: 'ebay.es', IT: 'ebay.it', NL: 'ebay.nl', BE: 'befr.ebay.be', AT: 'ebay.at' };
const VINTED_SITE = { IE: 'vinted.ie', GB: 'vinted.co.uk', DE: 'vinted.de', FR: 'vinted.fr', ES: 'vinted.es', IT: 'vinted.it', NL: 'vinted.nl', BE: 'vinted.be', AT: 'vinted.at', PT: 'vinted.pt', FI: 'vinted.fi', EU: 'vinted.ie' };
// [name, category, typical price, cycle]: a starting guess the person can change, never shown as their real price
// Subscription prices by country: [name, category, cycle, {country: [popular plan, [[plan, price, cycle if different]]]}], most common first.
// Researched 2026-12-18 from the services' own pages where possible; prices change, so people can always edit them.
const SUB_PRICES = [["Netflix","Streaming","month",{"IE":[1,[["Basic",11.99],["Standard",18.99],["Premium",25.99]]],"DE":[1,[["Standard with ads",6.99],["Standard",15.99],["Premium",21.99]]],"FR":[1,[["Standard with ads",7.99],["Standard",14.99],["Premium",21.99]]],"ES":[1,[["Standard with ads",8.99],["Standard",14.99],["Premium",21.99]]],"IT":[1,[["Standard with ads",7.99],["Standard",14.99],["Premium",21.99]]],"NL":[1,[["Basic",9.99],["Standard",15.99],["Premium",20.99]]],"BE":[1,[["Basic",10.99],["Standard",16.99],["Premium",21.99]]],"AT":[1,[["Basic",10.99],["Standard",15.99],["Premium",21.99]]],"PT":[1,[["Basic",8.99],["Standard",12.99],["Premium",17.99]]],"FI":[1,[["Basic",10.99],["Standard",15.99],["Premium",19.99]]],"GB":[1,[["Standard with ads",7.99],["Standard",13.99],["Premium",20.99]]],"US":[1,[["Standard with ads",8.99],["Standard",19.99],["Premium",26.99]]],"CA":[1,[["Standard with ads",7.99],["Standard",18.99],["Premium",23.99]]],"SA":[1,[["Basic",37.0],["Standard",57.0],["Premium",73.0]]]}],["Spotify","Music","month",{"IE":[0,[["Individual",12.99],["Duo",17.99],["Family",21.99],["Student",6.99]]],"DE":[0,[["Individual",12.99],["Duo",18.99],["Family",21.99],["Student",6.99]]],"FR":[0,[["Individual",12.14],["Duo",17.2],["Family",21.24],["Student",7.07]]],"ES":[0,[["Individual",11.99],["Duo",16.99],["Family",20.99],["Student",5.99]]],"IT":[0,[["Individual",11.99],["Duo",16.99],["Family",20.99],["Student",6.49]]],"NL":[0,[["Individual",13.99],["Duo",19.99],["Family",23.99],["Student",7.49]]],"BE":[0,[["Individual",13.99],["Duo",19.99],["Family",23.99],["Student",7.49]]],"AT":[0,[["Individual",12.99],["Duo",17.99],["Family",20.99],["Student",6.99]]],"PT":[0,[["Individual",8.99],["Duo",11.99],["Family",14.99],["Student",4.99]]],"FI":[0,[["Individual",12.99],["Duo",18.49],["Family",21.99],["Student",7.49]]],"GB":[0,[["Individual",12.99],["Duo",17.99],["Family",21.99],["Student",5.99]]],"US":[0,[["Individual",12.99],["Duo",18.99],["Family",21.99],["Student",6.99]]],"CA":[0,[["Individual",13.99],["Duo",19.99],["Family",23.99],["Student",6.39]]],"SA":[0,[["Premium Standard",23.99],["Premium Platinum",59.99],["Student",12.99]]]}],["Amazon Prime","Shopping","month",{"IE":[0,[["Monthly",3.99]]],"DE":[0,[["Monthly",8.99],["Yearly",89.9,"year"]]],"FR":[0,[["Monthly",6.99],["Yearly",69.9,"year"]]],"ES":[0,[["Monthly",4.99],["Yearly",49.9,"year"]]],"IT":[0,[["Monthly",4.99],["Yearly",49.9,"year"]]],"NL":[0,[["Monthly",4.99],["Yearly",49.9,"year"]]],"BE":[0,[["Monthly",4.99],["Yearly",49.9,"year"]]],"AT":[0,[["Monthly",8.99],["Yearly",89.9,"year"]]],"PT":[0,[["Monthly",4.99],["Yearly",49.9,"year"]]],"GB":[0,[["Monthly",8.99],["Yearly",95.0,"year"]]],"US":[0,[["Monthly",14.99],["Yearly",139.0,"year"]]],"CA":[0,[["Monthly",9.99],["Yearly",99.0,"year"]]],"SA":[0,[["Monthly",16.0],["Yearly",140.0,"year"]]]}],["Disney+","Streaming","month",{"IE":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"DE":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"FR":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"ES":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"IT":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"NL":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"BE":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"AT":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"PT":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"FI":[1,[["Standard with ads",6.99],["Standard",10.99],["Premium",15.99]]],"GB":[1,[["Standard with ads",6.99],["Standard",11.99],["Premium",15.99]]],"US":[1,[["Basic (with ads)",12.99],["Premium",21.49]]],"CA":[1,[["Standard with ads",9.99],["Standard",14.99],["Premium",18.99]]]}],["YouTube Premium","Streaming","month",{"IE":[1,[["Premium Lite",8.99],["Individual",15.99],["Family",27.99],["Student",8.99]]],"DE":[1,[["Premium Lite",7.99],["Individual",14.99],["Family",27.99],["Student",8.99]]],"FR":[1,[["Premium Lite",7.99],["Individual",12.99],["Duo",19.99],["Family",29.99],["Student",7.99]]],"ES":[1,[["Premium Lite",7.99],["Individual",13.99],["Family",25.99],["Student",7.99]]],"IT":[1,[["Premium Lite",7.99],["Individual",13.99],["Family",25.99],["Student",7.99]]],"NL":[1,[["Premium Lite",7.99],["Individual",13.99],["Family",26.99],["Student",7.99]]],"BE":[1,[["Premium Lite",7.99],["Individual",14.99],["Family",27.99],["Student",8.99]]],"AT":[1,[["Premium Lite",7.99],["Individual",13.99],["Family",25.99],["Student",7.99]]],"PT":[1,[["Premium Lite",6.99],["Individual",11.99],["Family",20.99],["Student",6.99]]],"FI":[1,[["Premium Lite",7.99],["Individual",13.99],["Family",25.99],["Student",7.99]]],"GB":[1,[["Premium Lite",7.99],["Individual",12.99],["Family",19.99],["Student",7.99]]],"US":[1,[["Premium Lite",8.99],["Individual",15.99],["Family",26.99],["Student",8.99]]],"CA":[1,[["Premium Lite",7.99],["Individual",12.99],["Family",22.99],["Student",7.99]]],"SA":[0,[["Individual",26.99],["Family",49.99],["Student",14.99]]]}],["Apple Music","Music","month",{"IE":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"DE":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"FR":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"ES":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"IT":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"NL":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"BE":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"AT":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"PT":[0,[["Individual",6.99],["Family",10.99],["Student",3.99]]],"FI":[0,[["Individual",11.99],["Family",19.99],["Student",6.99]]],"GB":[0,[["Individual",11.99],["Family",18.99],["Student",5.99]]],"US":[0,[["Individual",10.99],["Family",16.99],["Student",5.99]]],"CA":[0,[["Individual",11.99],["Family",19.99],["Student",5.99]]],"SA":[0,[["Individual",21.99],["Family",32.99],["Student",10.99]]]}],["iCloud+","Software & apps","month",{"IE":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"DE":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"FR":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"ES":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"IT":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"NL":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"BE":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"AT":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"PT":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"FI":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"GB":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",8.99]]],"US":[0,[["50 GB",0.99],["200 GB",2.99],["2 TB",9.99]]],"CA":[0,[["50 GB",1.29],["200 GB",3.99],["2 TB",12.99]]],"SA":[0,[["50 GB",3.99],["200 GB",12.99],["2 TB",44.99]]]}],["ChatGPT Plus","Software & apps","month",{"IE":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"DE":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"FR":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"ES":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"IT":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"NL":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"BE":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"AT":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"PT":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"FI":[1,[["Go",8.99],["Plus",22.99],["Pro",102.99]]],"GB":[1,[["Go",7.99],["Plus",19.99],["Pro",99.99]]],"US":[1,[["Go",8.0],["Plus",20.0],["Pro",100.0]]],"CA":[1,[["Go",11.99],["Plus",27.99],["Pro",139.99]]],"SA":[1,[["Go",29.99],["Plus",74.99],["Pro",374.99]]]}],["Xbox Game Pass","Gaming","month",{"IE":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"DE":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"FR":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"ES":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"IT":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"NL":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"BE":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"AT":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"PT":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"FI":[2,[["Essential",8.99],["Premium",12.99],["Ultimate",20.99],["PC Game Pass",12.99]]],"GB":[2,[["Essential",6.99],["Premium",10.99],["Ultimate",22.99],["PC Game Pass",10.99]]],"US":[2,[["Essential",9.99],["Premium",14.99],["Ultimate",29.99],["PC Game Pass",16.49]]],"CA":[2,[["Essential",12.99],["Premium",19.99],["Ultimate",35.99],["PC Game Pass",21.99]]],"SA":[2,[["Essential",29.99],["Premium",44.99],["Ultimate",89.99],["PC Game Pass",44.99]]]}],["PlayStation Plus","Gaming","month",{"IE":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"DE":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"FR":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"ES":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"IT":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"NL":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"BE":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"AT":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"PT":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"FI":[0,[["Essential",9.99],["Extra",13.99],["Premium",16.99]]],"GB":[0,[["Essential",7.99],["Extra",10.99],["Premium",13.49]]],"US":[0,[["Essential",10.99],["Extra",14.99],["Premium",17.99]]],"CA":[0,[["Essential",14.49],["Extra",19.99],["Premium",23.49]]],"SA":[0,[["Essential",37.49],["Extra",52.49],["Premium",63.99]]]}],["Apple TV+","Streaming","month",{"IE":[0,[["Monthly",9.99]]],"DE":[0,[["Monthly",9.99]]],"FR":[0,[["Monthly",9.99]]],"ES":[0,[["Monthly",9.99]]],"IT":[0,[["Monthly",9.99]]],"NL":[0,[["Monthly",9.99]]],"BE":[0,[["Monthly",9.99]]],"AT":[0,[["Monthly",9.99]]],"PT":[0,[["Monthly",9.99]]],"FI":[0,[["Monthly",9.99]]],"GB":[0,[["Monthly",9.99]]],"US":[0,[["Monthly",14.99]]],"CA":[0,[["Monthly",12.99]]],"SA":[0,[["Monthly",24.99]]]}],["Google One","Software & apps","month",{"IE":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"DE":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"FR":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"ES":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"IT":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"NL":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"BE":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"AT":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"PT":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"FI":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",21.99]]],"GB":[0,[["Basic 100 GB",1.59],["Premium 2 TB",7.99],["Google AI Pro",18.99]]],"US":[0,[["Basic 100 GB",1.99],["Premium 2 TB",9.99],["Google AI Pro",19.99]]],"CA":[0,[["Basic 100 GB",2.79],["Premium 2 TB",13.99],["Google AI Pro",26.99]]],"SA":[0,[["Basic 100 GB",7.99],["Premium 2 TB",37.99],["Google AI Pro",79.99]]]}],["Microsoft 365","Software & apps","month",{"IE":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"DE":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"FR":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"ES":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"IT":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"NL":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"BE":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"AT":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"PT":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"FI":[1,[["Basic",2.0],["Personal",10.0],["Family",13.0]]],"GB":[1,[["Basic",1.99],["Personal",8.49],["Family",10.99]]],"US":[1,[["Basic",1.99],["Personal",9.99],["Family",12.99]]],"CA":[1,[["Basic",2.79],["Personal",13.99],["Family",17.99]]],"SA":[1,[["Basic",7.99],["Personal",37.99],["Family",49.99]]]}],["Nintendo Switch Online","Gaming","year",{"IE":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"DE":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"FR":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"ES":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"IT":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"NL":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"BE":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"AT":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"PT":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"FI":[0,[["Individual",19.99],["Individual + Expansion Pack",39.99],["Family",34.99],["Family + Expansion Pack",69.99]]],"GB":[0,[["Individual",17.99],["Individual + Expansion Pack",34.99],["Family",31.49],["Family + Expansion Pack",59.99]]],"US":[0,[["Individual",19.99],["Individual + Expansion Pack",49.99],["Family",34.99],["Family + Expansion Pack",79.99]]],"CA":[0,[["Individual",24.99],["Individual + Expansion Pack",64.99],["Family",44.99],["Family + Expansion Pack",99.99]]]}],["Audible","Other","month",{"DE":[0,[["Premium Plus",9.95]]],"FR":[0,[["Premium Plus",9.95]]],"ES":[0,[["Premium Plus",9.99]]],"IT":[0,[["Premium Plus",9.99]]],"AT":[0,[["Premium Plus",9.95]]],"GB":[0,[["Premium Plus",8.99]]],"US":[1,[["Plus",8.99],["Premium Plus",14.95]]],"CA":[0,[["Premium Plus",14.95]]]}],["Max (HBO Max)","Streaming","month",{"IE":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"DE":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"FR":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"ES":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"IT":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"NL":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"BE":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"AT":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"PT":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"FI":[1,[["Basic with ads",6.99],["Standard",10.99],["Premium",15.99]]],"GB":[1,[["Basic with ads",4.99],["Standard",9.99],["Premium",14.99]]],"US":[1,[["Basic with ads",10.99],["Standard",18.49],["Premium",22.99]]]}],["Paramount+","Streaming","month",{"IE":[1,[["Basic with ads",5.99],["Standard",8.99],["Premium",11.99]]],"DE":[1,[["Basic with ads",5.99],["Standard",8.99],["Premium",11.99]]],"FR":[1,[["Basic with ads",5.99],["Standard",8.99],["Premium",11.99]]],"IT":[1,[["Basic with ads",5.99],["Standard",8.99],["Premium",11.99]]],"AT":[1,[["Basic with ads",5.99],["Standard",8.99],["Premium",11.99]]],"GB":[1,[["Basic with ads",4.99],["Standard",8.99],["Premium",12.99]]],"US":[0,[["Essential",8.99],["Premium",13.99]]],"CA":[1,[["Basic",7.99],["Premium",13.99]]]}],["Crunchyroll","Streaming","month",{"IE":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"DE":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"FR":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"ES":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"IT":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"NL":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"BE":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"AT":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"PT":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"FI":[1,[["Fan",6.99],["Mega Fan",9.99],["Ultimate Fan",13.99]]],"GB":[1,[["Fan",5.99],["Mega Fan",8.99],["Ultimate Fan",12.99]]],"US":[1,[["Fan",9.99],["Mega Fan",13.99],["Ultimate Fan",17.99]]],"CA":[1,[["Fan",10.99],["Mega Fan",14.99],["Ultimate Fan",19.99]]],"SA":[1,[["Fan",19.99],["Mega Fan",29.99],["Ultimate Fan",39.99]]]}],["Duolingo Super","Software & apps","month",{"IE":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"DE":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"FR":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"ES":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"IT":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"NL":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"BE":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"AT":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"PT":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"FI":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"GB":[0,[["Super",11.99],["Super Family",99.99,"year"]]],"US":[0,[["Super",12.99],["Super Family",119.99,"year"]]],"CA":[0,[["Super",16.99],["Super Family",159.99,"year"]]],"SA":[0,[["Super",49.99],["Super Family",449.99,"year"]]]}],["Snapchat+","Software & apps","month",{"IE":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"DE":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"FR":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"ES":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"IT":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"NL":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"BE":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"AT":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"PT":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"FI":[0,[["Snapchat+",4.49],["Platinum",9.99]]],"GB":[0,[["Snapchat+",3.99],["Platinum",8.99]]],"US":[0,[["Snapchat+",3.99],["Platinum",8.99]]],"CA":[0,[["Snapchat+",4.99],["Platinum",11.99]]],"SA":[0,[["Snapchat+",14.99],["Platinum",33.99]]]}],["Discord Nitro","Software & apps","month",{"IE":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"DE":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"FR":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"ES":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"IT":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"NL":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"BE":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"AT":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"PT":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"FI":[1,[["Nitro Basic",3.49],["Nitro",10.99]]],"GB":[1,[["Nitro Basic",2.99],["Nitro",9.99]]],"US":[1,[["Nitro Basic",2.99],["Nitro",9.99]]],"CA":[1,[["Nitro Basic",3.99],["Nitro",13.49]]],"SA":[1,[["Nitro Basic",11.99],["Nitro",37.99]]]}],["Uber One","Food & delivery","month",{"IE":[0,[["Monthly",5.99]]],"DE":[0,[["Monthly",4.99]]],"FR":[0,[["Monthly",5.99]]],"ES":[0,[["Monthly",4.99]]],"IT":[0,[["Monthly",4.99]]],"NL":[0,[["Monthly",5.99]]],"BE":[0,[["Monthly",5.99]]],"AT":[0,[["Monthly",4.99]]],"PT":[0,[["Monthly",4.99]]],"GB":[0,[["Monthly",5.99]]],"US":[0,[["Monthly",9.99]]],"CA":[0,[["Monthly",9.99]]]}],["DAZN","Streaming","month",{"IE":[0,[["Monthly",14.99]]],"DE":[0,[["Super Sports",44.99],["Unlimited",64.99]]],"ES":[0,[["Fútbol",29.99],["Total",44.99]]],"IT":[1,[["Start",19.99],["Standard",34.99],["Plus",44.99]]],"AT":[0,[["Super Sports",44.99],["Unlimited",64.99]]],"PT":[0,[["Monthly",19.99]]],"GB":[0,[["Standard",14.99],["Ultimate",24.99]]],"US":[0,[["Standard",24.99]]],"CA":[0,[["Standard",34.99]]]}],["Sky","Streaming","month",{"IE":[0,[["Sky Signature",35.0],["Sky Ultimate TV",45.0],["Signature + Sports",65.0]]],"GB":[0,[["Sky Essential TV",15.0],["Sky Ultimate TV",26.0],["Essential TV + Sports",46.0]]]}],["NOW","Streaming","month",{"IE":[0,[["Entertainment",12.99],["Cinema",12.99],["Sports",34.99]]],"GB":[0,[["Entertainment",9.99],["Cinema",9.99],["Sports",34.99]]]}],["Hulu","Streaming","month",{"US":[0,[["With Ads",11.99],["No Ads",19.99],["Live TV",89.99]]]}],["Peacock","Streaming","month",{"US":[0,[["Premium",10.99],["Premium Plus",16.99]]]}],["Crave","Streaming","month",{"CA":[2,[["Basic with ads",9.99],["Standard with ads",14.99],["Premium ad-free",22.99]]]}],["Shahid VIP","Streaming","month",{"SA":[0,[["VIP",29.99],["VIP + Sports",79.99]]]}],["OSN+","Streaming","month",{"SA":[0,[["Monthly",35.0]]]}],["Anghami Plus","Music","month",{"SA":[0,[["Plus",14.99],["Family",29.99]]]}]];
// everyday bills with typical amounts per currency (estimates; people edit them)
const GENERIC_SUBS = [['Gym membership', 'Fitness', 'month', { EUR: 40, GBP: 35, USD: 50, CAD: 55, SAR: 250 }], ['Phone plan', 'Phone & internet', 'month', { EUR: 20, GBP: 15, USD: 60, CAD: 60, SAR: 100 }],
  ['Broadband', 'Phone & internet', 'month', { EUR: 50, GBP: 35, USD: 70, CAD: 80, SAR: 300 }], ['Food delivery pass', 'Food & delivery', 'month', { EUR: 6.99, GBP: 5.99, USD: 9.99, CAD: 9.99, SAR: 29 }],
  ['Newspaper', 'News & magazines', 'month', { EUR: 10, GBP: 10, USD: 15, CAD: 15, SAR: 40 }], ['Car insurance', 'Insurance', 'year', { EUR: 600, GBP: 550, USD: 2000, CAD: 2000, SAR: 2500 }]];
// the services sold in the user's country, most common first ('another euro country' uses German prices)
function services() {
  const cc = country()[0] === 'EU' ? 'DE' : country()[0], cur = CUR();
  return [...SUB_PRICES.filter(s => s[3][cc]).map(([name, cat, cycle, c]) => ({ name, cat, cycle, popular: c[cc][0], plans: c[cc][1].map(([n, price, cy]) => ({ name: n, price, cycle: cy || cycle })) })),
    ...GENERIC_SUBS.map(([name, cat, cycle, amt]) => ({ name, cat, cycle, popular: 0, plans: [{ name: 'Typical', price: amt[cur] ?? amt.EUR, cycle }] }))];
}
const yearlyOf = s => Math.round(s.amount * PER[s.cycle] * 100) / 100;

// ---------- server ----------
async function api(action, data = {}) {
  let r;
  try { r = await fetch('/api/app', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, token: S.token, ...data }) }); }
  catch { throw new Error('No connection. Check your internet and try again.'); }
  let d = {}; try { d = await r.json(); } catch {}
  if (r.status === 401 && S.token && /sign in/i.test(d.error || '')) signOut();
  if (!r.ok) { const e = new Error(d.error || 'Something went wrong. Try again.'); e.status = r.status; throw e; }
  if (d.me) { S.me = d.me; unlocks(); }
  return d;
}
function toast(text, kind = 'ok') {
  const el = document.createElement('div'); el.className = 'toast ' + kind;
  el.innerHTML = ic(kind === 'err' ? 'circle-alert' : kind === 'info' ? 'info' : 'circle-check') + `<span>${esc(text)}</span>`;
  $('#toasts').appendChild(el); if (kind === 'err') { FX.play('error'); FX.buzz([20, 60, 20]); }
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 220); }, kind === 'err' ? 4500 : 2800);
}
function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.l = btn.innerHTML; btn.innerHTML = '<span class="spin"></span>' + (label ? esc(label) : ''); btn.disabled = true; }
  else if (btn.dataset.l != null) { btn.innerHTML = btn.dataset.l; btn.disabled = false; }
}
function signedIn(d) { S.token = d.token; S.me = d.me; store.set('sm_token', d.token); store.set('sm_had', '1'); applyTheme(); unlocks(); go('home'); if (!d.created) toast(`Welcome back, ${d.me.nick}`); }
function signOut() { S.token = null; S.me = null; store.set('sm_token', null); go('welcome'); }

// ---------- small helpers ----------
const ymdLocal = (d = new Date()) => d.toLocaleDateString('en-CA');
const daysTo = ymd => Math.round((Date.parse(ymd + 'T12:00:00Z') - Date.parse(ymdLocal() + 'T12:00:00Z')) / 864e5);
const dayName = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-IE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekday = ymd => (daysTo(ymd) <= 0 ? 'today' : daysTo(ymd) === 1 ? 'tomorrow' : new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-IE', { weekday: 'long', timeZone: 'UTC' }));
const inDays = n => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
function ago(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`; if (s < 172800) return 'yesterday';
  return new Date(iso).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' });
}
const initial = n => (String(n || '?').trim()[0] || '?').toUpperCase();
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const head = (title, sub = '', act = '') => `<header class="ph"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${act ? `<div class="ph-act">${act}</div>` : ''}</header>`;
const back = (href, label) => `<a class="back" href="${href}">${ic('chevron-left', 'sm')}${label}</a>`;
const avatarIn = m => m.avatar ? `<img src="${esc(m.avatar)}" alt="">` : esc(initial(m.nick));
// a centred square crop, small enough to store with the account
function squareShot(file, size = 256) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = size;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('That photo could not be opened. Try another one.')); };
    img.src = url;
  });
}
function countrySheet() {
  const el = sheet(`${sheetHead('Country and money', 'Prices and money in the app use your country’s currency.')}<div class="flags">${COUNTRY_LIST.map(([c, n, f]) => `<button class="flag-chip ${country()[0] === c ? 'on' : ''}" data-country="${c}" aria-pressed="${country()[0] === c}"><span class="flag" aria-hidden="true">${f}</span>${n}</button>`).join('')}</div>
    <p class="small muted mt12">Amounts you already saved keep their numbers. Change them by hand if needed.</p>`);
  $$('[data-country]', el).forEach(b => b.onclick = async () => {
    try { S.me = (await api('prefs', { prefs: { country: b.dataset.country } })).me; el.close(true); toast(`Money now shows in ${CUR()}`); rerender(); } catch (x) { toast(x.message, 'err'); }
  });
}
function avatarSheet() {
  const el = sheet(`${sheetHead('Profile picture', 'Only you can see it. It never shows on the leaderboard.')}
    <div class="stack s8"><button class="btn btn-primary" data-av="lib">${ic('image')}Choose a photo</button><button class="btn btn-secondary" data-av="cam">${ic('camera')}Take a photo</button>
    ${S.me.avatar ? `<button class="btn btn-ghost" data-av="del">${ic('x')}Remove photo</button>` : ''}</div>`);
  $$('[data-av]', el).forEach(b => b.onclick = async () => {
    try {
      if (b.dataset.av === 'del') { S.me = (await api('avatar', { remove: true })).me; el.close(true); toast('Photo removed'); return rerender(); }
      const f = await pickImage(b.dataset.av === 'cam'); if (!f) return;
      busy(b, true); S.me = (await api('avatar', { image: await squareShot(f) })).me; el.close(true); toast('Looking good!'); FX.play('success'); rerender();
    } catch (x) { busy(b, false); toast(x.message, 'err'); }
  });
}
const glow = (label, big, sub = '', chips = []) => `<section class="rhero sm"><p class="rh-label">${label}</p>${big}${sub ? `<p class="rh-sub">${sub}</p>` : ''}${chips.length ? `<div class="rh-chips">${chips.map(([i, t]) => `<span>${ic(i)}${t}</span>`).join('')}</div>` : ''}</section>`;
const bigNum = (key, to, fmt = 'big') => `<div class="rh-num" data-count="${key}" data-fmt="${fmt}" data-to="${to}">${fmt === 'big' ? bigEur(to) : num(to)}</div>`;
const confHtml = c => (c ? `<span class="conf c${{ low: 1, medium: 2, high: 3 }[c]}" title="${c} confidence" role="img" aria-label="${c} confidence"><i></i><i></i><i></i></span>` : '');
const confWord = c => ({ low: 'Low confidence', medium: 'Medium confidence', high: 'High confidence' }[c] || '');
const srcText = it => (it.scanId ? 'Checked against real sold listings' : it.src === 'room' ? 'Rough guess from a room photo' : 'Your own estimate');
const statusPill = s => ({ keep: '<span class="pill">Keeping</span>', selling: '<span class="pill gold">Selling</span>', sold: `<span class="pill green">${ic('check')}Sold</span>` }[s] || '');
const rangeText = it => (it.low === it.high ? eur(it.typical) : `${eur(it.low)}–${eur(it.high)}`);
const liveSubs = () => S.me.subs.filter(s => s.status !== 'cancelled').sort((a, b) => a.due.localeCompare(b.due));
const dueSoon = () => (S.me.prefs.renewals ? liveSubs().filter(s => s.remind && daysTo(s.due) <= s.remind) : []);
function download(text, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

// number count-ups, meters and rings animate in after each render (only when the value changed)
const bigEur = n => { const c = Math.round((+n || 0) * 100), i = Math.trunc(c / 100); return `${curSym()} ${i.toLocaleString('en-IE')}<small>.${String(c % 100).padStart(2, '0')}</small>`; };
function countUp(el, to, key, fmt, dur = 900) {
  const from = S.shown[key] ?? 0; S.shown[key] = to;
  const run = el._cu = {}, put = v => { if (fmt === bigEur) el.innerHTML = v; else el.textContent = v; };   // a newer count on the same number stops this one
  if (reduced() || from === to) { put(fmt(to)); return; }
  const t0 = performance.now();
  const step = t => { if (el._cu !== run) return; const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3; put(fmt(from + (to - from) * e)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// segmented controls get one pill that slides to the chosen option
function segs(root = document) {
  $$('.seg', root).forEach(g => { const b = $$(':scope > button', g), i = b.findIndex(x => x.getAttribute('aria-selected') === 'true'); g.style.setProperty('--n', b.length); g.style.setProperty('--i', Math.max(0, i)); if (i >= 0) g.classList.add('slide'); });
}
document.addEventListener('click', e => { if (e.target.closest('.seg')) requestAnimationFrame(() => segs()); });
const curVars = () => { const sym = curSym(), root = document.documentElement.style; root.setProperty('--cur-sym', JSON.stringify(sym)); root.setProperty('--cur-pad', sym.length > 1 ? '54px' : '30px'); };
function after() {
  curVars();
  segs(app);
  $$('[data-count]', app).forEach(el => countUp(el, +el.dataset.to, el.dataset.count, el.dataset.fmt === 'n' ? num : el.dataset.fmt === 'c' ? eurc : el.dataset.fmt === 'big' ? bigEur : eur));
  void app.offsetWidth;
  $$('.meter > i[data-w]').forEach(i => { i.style.width = Math.max(0, Math.min(100, +i.dataset.w)) + '%'; });
  $$('.ring .fl[data-off]').forEach(c => { c.style.strokeDashoffset = c.dataset.off; });
}

// ---------- sheets ----------
function sheet(html, { wide, onClose } = {}) {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  document.body.appendChild(bg); document.body.classList.add('locked');
  const el = $('.sheet', bg), prev = document.activeElement;
  const key = e => { if (e.key === 'Escape' && bg === $$('.sheet-bg').pop()) el.close(); };
  el.close = silent => {
    if (bg.classList.contains('out')) return;
    bg.classList.add('out'); document.removeEventListener('keydown', key);
    setTimeout(() => { bg.remove(); if (!$('.sheet-bg') && !$('.onb')) document.body.classList.remove('locked'); }, reduced() ? 0 : 180);
    if (!silent && onClose) onClose();
    prev?.focus?.({ preventScroll: true });
  };
  document.addEventListener('keydown', key);
  bg.addEventListener('click', e => { if (e.target === bg) el.close(); });
  $$('[data-close]', el).forEach(b => { b.onclick = () => el.close(); });
  // on phones, don't pop the keyboard open by itself
  setTimeout(() => (matchMedia('(pointer: coarse)').matches ? el : $('input:not([type=hidden]):not([type=checkbox]),select,textarea', el) || el).focus({ preventScroll: true }), 60);
  segs(el);
  return el;
}
const sheetHead = (title, sub = '') => `<div class="sh-head"><div><h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div><button class="icon-btn" data-close aria-label="Close">${ic('x')}</button></div>`;
function confirmBox(title, text, ok = 'Yes', danger = false) {
  return new Promise(res => {
    const el = sheet(`${sheetHead(esc(title))}<p class="muted">${esc(text)}</p><div class="sh-foot"><button class="btn btn-secondary" data-no>Not now</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${esc(ok)}</button></div>`, { onClose: () => res(false) });
    $('[data-no]', el).onclick = () => el.close();
    $('[data-yes]', el).onclick = () => { el.close(true); res(true); };
  });
}

// ---------- photos (shrunk and stripped of location data: canvas drops EXIF) ----------
function shrink(file, max) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const data = c.toDataURL('image/jpeg', 0.85);
      ok({ data: data.split(',')[1], url: data, type: 'image/jpeg' });
    };
    img.onerror = () => no(new Error('That file is not a photo we can read.'));
    img.src = url;
  });
}
function pickImage(capture) {
  return new Promise(ok => { const p = $('#pick'); p.value = ''; capture ? p.setAttribute('capture', 'environment') : p.removeAttribute('capture'); p.onchange = () => ok(p.files[0] || null); p.click(); });
}
// full-screen camera inside the app; falls back to the phone's own camera if it's blocked or missing
function camera(room) {
  if (!navigator.mediaDevices?.getUserMedia) return pickImage(true);
  return new Promise(async done => {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }); }
    catch { toast('Camera not available. Pick a photo instead.', 'info'); return done(await pickImage(true)); }
    const el = document.createElement('div'); el.className = 'cam'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Camera');
    el.innerHTML = `<video playsinline muted autoplay></video><div class="cam-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="cam-flash"></div>
      <div class="cam-top"><button class="cam-x" data-x aria-label="Close camera">${ic('x')}</button><span class="cam-tip">${ic(room ? 'scan' : 'camera', 'sm')}${room ? 'Fit the whole room in' : 'Fill the frame with the item'}</span><span style="width:44px"></span></div>
      <div class="cam-bot"><button class="cam-side" data-lib aria-label="Choose a photo instead">${ic('image')}</button><button class="shutter" data-snap aria-label="Take the photo"><i></i></button><span class="cam-side ghost"></span></div>`;
    document.body.appendChild(el); document.body.classList.add('locked');
    const v = $('video', el); v.srcObject = stream;
    const end = f => { stream.getTracks().forEach(t => t.stop()); el.classList.add('out'); setTimeout(() => { el.remove(); if (!$('.sheet-bg')) document.body.classList.remove('locked'); }, 220); document.removeEventListener('keydown', key); done(f); };
    const key = e => { if (e.key === 'Escape') end(null); };
    document.addEventListener('keydown', key);
    $('[data-x]', el).onclick = () => end(null);
    $('[data-lib]', el).onclick = async () => { const f = await pickImage(false); if (f) end(f); };
    $('[data-snap]', el).onclick = () => {
      if (!v.videoWidth) return;
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
      FX.play('shutter'); FX.buzz(18); el.classList.add('snap');
      c.toBlob(b => setTimeout(() => end(b), 260), 'image/jpeg', 0.9);
    };
    setTimeout(() => $('[data-snap]', el)?.focus(), 80);
  });
}
// a square thumbnail around (x, y), both 0-1. Thumbnails only ever live on this device.
function crop(url, x, y, frac = 0.34, size = 160) {
  return new Promise(ok => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height) * frac, c = document.createElement('canvas'); c.width = c.height = size;
      const sx = Math.max(0, Math.min(img.width - s, x * img.width - s / 2)), sy = Math.max(0, Math.min(img.height - s, y * img.height - s / 2));
      c.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, size, size); ok(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => ok(null); img.src = url;
  });
}
// shortcut: thumbnails sit in localStorage (about 5 KB each); move them to IndexedDB if people keep hundreds of items
const thumbs = { get: id => store.get('sm_t_' + id), set: (id, v) => v && store.set('sm_t_' + id, v), del: id => store.set('sm_t_' + id, null) };
const thumbHtml = (it, cls = '') => { const t = thumbs.get(it.id); return `<span class="tile-ic ${cls}">${t ? `<img src="${t}" alt="">` : ic(CAT_IC[it.cat] || 'package')}</span>`; };

// ---------- sound and vibration (made in the browser, no sound files). Soft and quiet on purpose. ----------
const pref = k => (S.me?.prefs ? S.me.prefs[k] !== false : store.get('sm_' + k) !== '0');
const FX = (() => {
  let ctx;
  const tone = (f, at, dur, { type = 'sine', vol = 0.05, to } = {}) => {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  };
  const noise = (at, dur, vol, f1, f2) => {
    const t = ctx.currentTime + at, b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.setValueAtTime(f1, t); bp.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.4); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(bp).connect(g).connect(ctx.destination); s.start(t);
  };
  const SOUNDS = {
    tap: () => tone(1900, 0, 0.035, { vol: 0.018 }),
    tick: () => tone(1320, 0, 0.09, { type: 'triangle', vol: 0.035 }),
    pop: i => tone(660 * 2 ** ((i % 6) / 12 * 2), 0, 0.14, { type: 'triangle', vol: 0.05, to: 990 * 2 ** ((i % 6) / 12 * 2) }),
    success: () => { tone(1047, 0, 0.35, { type: 'triangle', vol: 0.05 }); tone(1319, 0.09, 0.45, { type: 'triangle', vol: 0.045 }); tone(1568, 0.18, 0.6, { vol: 0.035 }); },
    cash: () => { [0, 0.07].forEach(a => { tone(2637, a, 0.25, { vol: 0.035 }); tone(3951, a + 0.01, 0.2, { vol: 0.02 }); }); tone(1319, 0.16, 0.5, { type: 'triangle', vol: 0.04 }); },
    whoosh: () => noise(0, 0.35, 0.05, 500, 3000),
    blip: i => tone(760 + (i * 7 % 5) * 90, 0, 0.05, { type: 'square', vol: 0.012, to: 980 + (i * 7 % 5) * 90 }),
    shutter: () => { noise(0, 0.06, 0.12, 3000, 1500); noise(0.07, 0.05, 0.08, 2000, 1200); },
    error: () => { tone(330, 0, 0.18, { type: 'triangle', vol: 0.04 }); tone(262, 0.12, 0.25, { type: 'triangle', vol: 0.04 }); },
  };
  return {
    play(name, arg) {
      if (!pref('sound') || document.hidden) return;
      try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); SOUNDS[name](arg); } catch {}
    },
    buzz(p = 8) { if (pref('haptics') && navigator.vibrate) try { navigator.vibrate(p); } catch {} },
  };
})();
// a quiet click and a tiny buzz on every button press
document.addEventListener('pointerdown', e => { if (e.target.closest('.btn, .chip, .seg button, button.li, a.li, .act, .tabs a, .opt, .choice, .item-card, .icon-btn, .pin, .side nav a, .switch input')?.matches(':not(:disabled)')) { FX.play('tap'); FX.buzz(6); } }, { passive: true });

const swRow = (k, t, sub, on) => `<label class="li sw-row"><div class="grow"><div class="t">${t}</div><div class="s">${sub}</div></div><span class="switch"><input type="checkbox" data-o="${k}" ${on ? 'checked' : ''}><i></i></span></label>`;
const FEEL = [['sound', 'Sound effects', 'Soft clicks, a chime when you find money. Turn off silent mode on your phone to hear them.'], ['haptics', 'Vibration', 'A tiny buzz when you tap (phones only)']];
function setFeel(k, on) { S.me.prefs[k] = on; store.set('sm_' + k, on ? null : '0'); if (on) { FX.play(k === 'sound' ? 'success' : 'tick'); FX.buzz([10, 40, 16]); if (k === 'sound') toast('Can’t hear anything? Turn off silent mode on your phone.', 'info'); } }

// ---------- celebrations ----------
function celebrate(big, sound = 'success') {
  if (sound) FX.play(sound); FX.buzz(big ? [12, 50, 24] : 14);
  if (reduced()) return;
  if (big && !$('.onb')) eddiePop();
  const b = document.createElement('div'); b.className = 'burst'; b.setAttribute('aria-hidden', 'true');
  const cols = ['#D6B66C', '#123D2D', '#F4E8C9', '#1F6B4F', '#E9D49B'];
  for (let i = 0; i < (big ? 56 : 28); i++) {
    const e = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 240;
    e.style.cssText = `left:50%;top:${big ? 34 : 55}%;background:${cols[i % 5]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d + 160}px;animation-delay:${Math.random() * 0.12}s`;
    b.appendChild(e);
  }
  document.body.appendChild(b); setTimeout(() => b.remove(), 1700);
}
function unlocks() {
  const m = S.me; if (!m?.achievements) return;
  const key = 'sm_ach_' + m.nick, done = m.achievements.filter(a => a.done).map(a => a.id), seen = store.get(key);
  store.set(key, JSON.stringify(done));
  if (seen == null) return;   // first time on this device: no fireworks for old wins
  let old = []; try { old = JSON.parse(seen); } catch {}
  m.achievements.filter(a => a.done && !old.includes(a.id)).forEach((a, i) => setTimeout(() => unlockCard(a), 500 + i * 2300));
}
function unlockCard(a) {
  const el = document.createElement('div'); el.className = 'unlock'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="medal">${ic(ACH_IC[a.icon] || 'award')}</div><div class="grow"><p class="eyebrow gold-ink">Achievement unlocked</p><h2 class="mt4">${esc(a.title)}</h2><p class="muted tiny mt4">${esc(a.how)}</p></div>`;
  document.body.appendChild(el); celebrate(true);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  el.onclick = close; setTimeout(close, 2000);
}

// ---------- hover / focus tooltips for chart marks ----------
(() => {
  let tip;
  const show = e => {
    const t = e.target.closest?.('[data-tip]'); if (!t) return;
    tip ||= Object.assign(document.createElement('div'), { className: 'tip', role: 'tooltip' });
    tip.innerHTML = t.dataset.tip; document.body.appendChild(tip);
    const r = t.getBoundingClientRect();
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  };
  const hide = () => tip?.remove();
  document.addEventListener('pointerover', show); document.addEventListener('focusin', show);
  document.addEventListener('pointerout', e => { if (!e.relatedTarget?.closest?.('[data-tip]')) hide(); });
  document.addEventListener('focusout', hide); addEventListener('scroll', hide, { passive: true });
})();

// ---------- King Eddie, the mascot: a gold coin made of stacked discs, spun in CSS 3D ----------
let eddieN = 0;
function eddie(mood = 'happy', cur = CUR()) {
  const sign = (MASCOTS[cur] || MASCOTS.EUR)[1];
  const n = ++eddieN, ink = '#3f2708', bv = `filter="url(#bv${n})"`;
  const METAL = { CAD: [['#ffe8cf', '#e59a5a', '#b5622a', '#7a3d16'], ['#ffdcb8', '#cf8445', '#8c4c1f', '#55280c'], '#8a4a1c', 26], SAR: [['#ffffff', '#e3e7ec', '#b4bcc6', '#848d98'], ['#fff4c2', '#e6b84e', '#a87720', '#6e4b0e'], '#5d6672', 41] };
  const [fc, rc, signInk, hue] = METAL[cur] || [['#fff6d2', '#f0c964', '#c8952e', '#9c6d1c'], ['#fff4c2', '#e6b84e', '#a87720', '#6e4b0e'], '#9a6a18', 41];
  const defs = `<defs><radialGradient id="ef${n}" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="${fc[0]}"/><stop offset=".45" stop-color="${fc[1]}"/><stop offset=".8" stop-color="${fc[2]}"/><stop offset="1" stop-color="${fc[3]}"/></radialGradient>
    <linearGradient id="er${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${rc[0]}"/><stop offset=".35" stop-color="${rc[1]}"/><stop offset=".7" stop-color="${rc[2]}"/><stop offset="1" stop-color="${rc[3]}"/></linearGradient>
    <filter id="bv${n}" x="-20%" y="-30%" width="140%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b"/>
      <feSpecularLighting in="b" surfaceScale="3" specularConstant="1.1" specularExponent="16" lighting-color="#fff4cf" result="s"><feDistantLight azimuth="225" elevation="38"/></feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/><feOffset in="SourceAlpha" dx="1.4" dy="2.4" result="o"/><feGaussianBlur in="o" stdDeviation="1.4" result="ob"/>
      <feFlood flood-color="#4a3005" flood-opacity=".55"/><feComposite in2="ob" operator="in" result="sh"/><feMerge><feMergeNode in="sh"/><feMergeNode in="SourceGraphic"/><feMergeNode in="s2"/></feMerge></filter></defs>`;
  const disk = `${defs}<circle cx="100" cy="100" r="99" fill="url(#er${n})" ${bv}/><circle cx="100" cy="100" r="86" fill="url(#ef${n})"/>
    <circle cx="100" cy="100" r="85" fill="none" stroke="#5a3c08" stroke-opacity=".35" stroke-width="3"/><circle cx="100" cy="100" r="92.5" fill="none" stroke="#fff3c4" stroke-opacity=".55" stroke-width="2.2" stroke-dasharray=".1 5.2" stroke-linecap="round"/>`;
  const crown = `<g transform="translate(100 6)" ${bv}><path d="M-34 6l-6-34 20 16 20-26 20 26 20-16-6 34z" fill="url(#er${n})" stroke="#8a5f12" stroke-width="2" stroke-linejoin="round"/><circle cx="-20" cy="-2" r="4.5" fill="#d42a22"/><circle cy="-4" r="5" fill="#1fae74"/><circle cx="20" cy="-2" r="4.5" fill="#d42a22"/></g>`;
  // Pound Percy: black top hat and a gold monocle
  const tophat = `<g ${bv}><rect x="58" y="-30" width="84" height="40" rx="5" fill="#1c1c22" stroke="#000" stroke-width="2"/><rect x="58" y="-2" width="84" height="9" fill="#7a1f2b"/>
    <ellipse cx="100" cy="11" rx="62" ry="9" fill="#26262e" stroke="#000" stroke-width="2"/><rect x="66" y="-26" width="10" height="30" rx="4" fill="#fff" opacity=".12"/></g>`;
  const monocle = `<g><circle cx="126" cy="104" r="21" fill="#fff" fill-opacity=".18" stroke="#c99a3b" stroke-width="4"/><path d="M146 112q14 22 6 52" fill="none" stroke="#c99a3b" stroke-width="2.5" stroke-dasharray="3 3"/></g>`;
  // Dollar Danny: brown cowboy hat
  const cowboy = `<g ${bv}><path d="M18 12q82 26 164 0q-6 16-82 20t-82-20z" fill="#7b4a22" stroke="#4a2a10" stroke-width="2"/>
    <path d="M56 12q-4-44 26-40q18 8 18 8q0 0 18-8q30-4 26 40q-44 10-88 0z" fill="#8b5a2b" stroke="#4a2a10" stroke-width="2"/><path d="M57 2q43 8 86 0v8q-43 8-86 0z" fill="#3b2412"/></g>`;
  // Captain Loonie: big red headphones with white maple leaves, then a navy captain's cap with gold braid on top; red music notes
  const captain = `<g ${bv}><path d="M18 104q0-92 82-92t82 92" fill="none" stroke="#2a2a30" stroke-width="10" stroke-linecap="round"/>
    <rect x="-6" y="78" width="30" height="54" rx="14" fill="#d52b1e" stroke="#7d140c" stroke-width="3"/><rect x="176" y="78" width="30" height="54" rx="14" fill="#d52b1e" stroke="#7d140c" stroke-width="3"/>
    <g fill="#fff"><path transform="translate(9 105)" d="${'M0-9l2.2 4.4 3.6-1.8-1.3 4.4h3.5l-4.4 3.5.9 3.1-4.5-1.8-4.5 1.8.9-3.1-4.4-3.5h3.5l-1.3-4.4 3.6 1.8z'}"/><path transform="translate(191 105)" d="${'M0-9l2.2 4.4 3.6-1.8-1.3 4.4h3.5l-4.4 3.5.9 3.1-4.5-1.8-4.5 1.8.9-3.1-4.4-3.5h3.5l-1.3-4.4 3.6 1.8z'}"/></g></g>
    <g ${bv}><path d="M44 4q6-40 56-40t56 40z" fill="#1f2b55" stroke="#0e1630" stroke-width="2"/><path d="M40 4h120v9H40z" fill="#121a36"/>
    <path d="M44 6h112" stroke="#e9c46a" stroke-width="3" stroke-dasharray="6 4"/><path d="M34 14q66 18 132 0l-8 12q-58 12-116 0z" fill="#0b0f1e"/>
    <circle cx="100" cy="-14" r="12" fill="#f4d27a" stroke="#b8862a" stroke-width="2"/><path transform="translate(100 -13)" d="${'M0-9l2.2 4.4 3.6-1.8-1.3 4.4h3.5l-4.4 3.5.9 3.1-4.5-1.8-4.5 1.8.9-3.1-4.4-3.5h3.5l-1.3-4.4 3.6 1.8z'}" fill="#d52b1e"/></g>
    <g fill="#d52b1e" font-family="Inter,system-ui,sans-serif" font-weight="800"><text x="186" y="66" font-size="28">♪</text><text x="-6" y="64" font-size="24">♫</text></g>`;
  // Riyal Rayan: red and white shemagh draped over the head and down both sides, black double agal on top
  const shemagh = `<defs><pattern id="sm${n}" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="11" height="11" fill="#fdfcf8"/><rect width="5.5" height="5.5" fill="#cf1f2e"/><rect x="5.5" y="5.5" width="5.5" height="5.5" fill="#cf1f2e"/><rect x="2" y="2" width="1.6" height="1.6" fill="#fdfcf8"/></pattern>
    <linearGradient id="ss${n}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>
    <g ${bv}><path d="M4 196C-6 120 6 40 40 6Q100-34 160 6c34 34 46 114 36 190l-30 2c6-74 0-120-20-146Q124 26 100 26T54 52C34 78 28 124 34 198z" fill="url(#sm${n})" stroke="#a5131f" stroke-width="2"/>
    <path d="M4 196C-6 120 6 40 40 6Q100-34 160 6c34 34 46 114 36 190l-30 2c6-74 0-120-20-146Q124 26 100 26T54 52C34 78 28 124 34 198z" fill="url(#ss${n})"/>
    <path d="M54 52Q100 18 146 52" fill="none" stroke="#fdfcf8" stroke-width="5" stroke-linecap="round"/>
    <g stroke="#cf1f2e" stroke-width="2.4" stroke-linecap="round">${[6, 12, 18, 24, 30].map(x => `<path d="M${x} 197v9M${x + 162} 197v9"/>`).join('')}</g></g>
    <g ${bv}><ellipse cx="100" cy="2" rx="58" ry="11" fill="none" stroke="#151515" stroke-width="7"/><ellipse cx="100" cy="12" rx="62" ry="11" fill="none" stroke="#151515" stroke-width="7"/>
    <ellipse cx="100" cy="0" rx="58" ry="11" fill="none" stroke="#5a5a5a" stroke-width="1.5" opacity=".6"/></g>`;
  const hat = { GBP: tophat, USD: cowboy, CAD: captain, SAR: shemagh }[cur] || crown, extra = cur === 'GBP' ? monocle : '';
  const face = `<svg viewBox="0 -32 200 232">${disk}<g ${bv}><text x="100" y="64" text-anchor="middle" font-size="26" font-weight="800" fill="${signInk}" font-family="Inter,system-ui,sans-serif">${sign}</text>
    <g class="f-happy"><g class="eyes"><circle cx="74" cy="104" r="12" fill="${ink}"/><circle cx="126" cy="104" r="12" fill="${ink}"/><circle cx="70" cy="99" r="4" fill="#fff"/><circle cx="122" cy="99" r="4" fill="#fff"/></g>
      <g class="mouth"><path d="M74 126h52q-4 32-26 32t-26-32z" fill="${ink}"/><ellipse cx="100" cy="148" rx="13" ry="7" fill="#d8434a"/></g></g>
    <g class="f-petty"><g class="eyes"><ellipse cx="74" cy="108" rx="12" ry="6" fill="${ink}"/><ellipse cx="126" cy="108" rx="12" ry="6" fill="${ink}"/></g>
      <path d="M60 98h24M116 92l24 6" stroke="${ink}" stroke-width="6" stroke-linecap="round"/><path class="mouth" d="M78 142q20 8 46-8" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/></g>
    <g class="f-wow"><g class="eyes"><circle cx="74" cy="102" r="15" fill="${ink}"/><circle cx="126" cy="102" r="15" fill="${ink}"/><circle cx="69" cy="96" r="5" fill="#fff"/><circle cx="121" cy="96" r="5" fill="#fff"/><circle cx="79" cy="108" r="2.5" fill="#fff"/><circle cx="131" cy="108" r="2.5" fill="#fff"/></g>
      <g class="mouth"><ellipse cx="100" cy="142" rx="17" ry="19" fill="${ink}"/><ellipse cx="100" cy="152" rx="11" ry="6" fill="#d8434a"/></g></g></g>
    <ellipse cx="56" cy="128" rx="13" ry="8" fill="#e5766c" opacity=".4"/><ellipse cx="144" cy="128" rx="13" ry="8" fill="#e5766c" opacity=".4"/>${extra}${hat}</svg>`;
  const back = `<svg viewBox="0 -32 200 232">${disk}<circle cx="100" cy="100" r="72" fill="none" stroke="#a87720" stroke-width="2.5" stroke-dasharray="3 6" ${bv}/>
    <text x="100" y="130" text-anchor="middle" font-size="${sign.length > 1 ? 60 : 86}" font-weight="800" fill="${signInk}" font-family="Inter,system-ui,sans-serif" ${bv}>${sign}</text>${hat}</svg>`;
  // the coin's ridged edge: 40 strips stood up around the rim, so it has real thickness when it turns
  const rim = Array.from({ length: 40 }, (_, i) => { const a = i * 9, l = 34 + 30 * (0.5 + 0.5 * Math.cos((a + 40) * Math.PI / 180));
    return `<i class="rim" style="transform:rotateZ(${a}deg) translateY(calc(var(--s) * -.495)) rotateX(90deg);--l:${l.toFixed(0)}%"></i>`; }).join('');
  return `<div class="eddie ${mood}" style="--rh:${hue};--rs:${cur === 'CAD' ? 62 : 72}%" aria-hidden="true"><div class="coin">${rim}<div class="back">${back}</div><div class="face">${face}</div></div></div>`;
}
function mood(ed, m, ms) {
  if (!ed) return; clearTimeout(ed._mt); ed.classList.remove('happy', 'petty', 'wow'); ed.classList.add(m);
  if (ms) ed._mt = setTimeout(() => mood(ed, 'happy'), ms);
}
function whirl(ed) { if (!ed || reduced()) return; ed.classList.remove('whirl'); void ed.offsetWidth; ed.classList.add('whirl'); FX.play('whoosh'); FX.buzz([8, 30, 8]); }
// types Eddie's line into a speech bubble with squeaky blips; screen readers get the whole line at once
// keep: HTML shown at once above the typed text (onboarding keeps the question there while Eddie reacts)
function say(bub, html, ed, keep = '') {
  const tpl = document.createElement('template'); tpl.innerHTML = html;   // inert: turns &#39; back into ' without running anything
  const run = bub._say = {}, plain = tpl.content.textContent, vis = bub.firstElementChild, sr = bub.lastElementChild;
  sr.textContent = plain;
  return new Promise(res => {
    const done = () => { if (bub._say === run) { vis.innerHTML = keep + html; ed?.classList.remove('talk'); } res(); };
    if (reduced() || !html) return done();
    run.skip = done; ed?.classList.add('talk'); bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop');
    let i = 0;
    const step = () => {
      if (bub._say !== run || !bub.isConnected) return res();
      if (keep) vis.innerHTML = keep + esc(plain.slice(0, ++i)); else vis.textContent = plain.slice(0, ++i);
      bub.scrollTop = bub.scrollHeight;
      if (i % 3 === 1 && plain[i - 1] !== ' ') FX.play('blip', i);
      if (i >= plain.length) return done();
      setTimeout(step, /[.!?]/.test(plain[i - 1]) ? 180 : /,/.test(plain[i - 1]) ? 110 : 22);
    };
    step();
  });
}
const bubble = (cls = '') => `<div class="bubble ${cls}"><p aria-hidden="true"></p><span class="sr" aria-live="polite"></span></div>`;
// drag Eddie anywhere in his sky; a tap (or Enter) makes him spin and hop to a new spot
function movable(btn, ed, onTap) {
  let x = 0, y = 0, sx = null, sy, ox, oy, moved = false;
  const sky = () => btn.closest('.eddie-sky').getBoundingClientRect();
  const put = () => { const r = sky(); x = Math.max(-r.width / 2, Math.min(r.width / 2, x)); y = Math.max(-r.height / 2, Math.min(r.height / 2, y)); btn.style.translate = `${x}px ${y}px`; };
  btn.onpointerdown = e => { sx = e.clientX; sy = e.clientY; ox = x; oy = y; moved = false; btn.setPointerCapture?.(e.pointerId); btn.classList.add('held'); };
  btn.onpointermove = e => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; if (moved) { x = ox + dx; y = oy + dy; put(); } };
  btn.onpointerup = btn.onpointercancel = () => { sx = null; btn.classList.remove('held'); };
  btn.onclick = () => { if (moved) { moved = false; return; } const r = sky(); x = (Math.random() - 0.5) * r.width * 0.7; y = (Math.random() - 0.5) * r.height * 0.5; put(); onTap?.(); whirl($('.eddie', btn) || ed); };
}
// a quick King Eddie cameo for big wins (goal reached, Gold, achievements)
function eddiePop(line) {
  if (reduced() || $('.eddie-pop')) return;
  const p = document.createElement('div'); p.className = 'eddie-pop'; p.setAttribute('aria-hidden', 'true');
  p.innerHTML = eddie('wow') + (line ? `<b>${esc(line)}</b>` : ''); document.body.appendChild(p);
  setTimeout(() => p.classList.add('out'), 1700); setTimeout(() => p.remove(), 2100);
}

// ---------- views ----------
const V = {};

V.welcome = () => {
  let mode = 'new';
  const hi = { new: `Hey, I’m <b>${mascot()[0]}!</b> There’s money hiding in your home. Make an account below and let’s find it.`, old: 'You’re back! I missed you. Well, I missed your money. Sign in below.' };
  app.innerHTML = `<div class="auth">
  <section class="auth-brand">
    <div class="logo"><span class="logo-mark">${ic('sofa')}</span>Sofa Money</div>
    <h1 class="sr">Sofa Money</h1>
    <div class="eddie-sky"><div class="eddie-fly"><button class="eddie-btn" id="ed" aria-label="Move ${mascot()[0]}">${eddie()}</button></div><i class="eddie-shadow"></i><i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i></div>
    ${bubble()}
    <ul class="auth-points">
      <li>${ic('scan')}<span>Scan a room and see what’s worth selling</span></li>
      <li>${ic('credit-card')}<span>Track subscriptions and get reminded before they renew</span></li>
      <li>${ic('piggy-bank')}<span>Save towards goals and level up as you go</span></li>
    </ul>
  </section>
  <section class="auth-form">
    <div><h2 id="ah">Create your account</h2><p class="muted mt4" id="asub">Free to start. No bank details, ever.</p></div>
    <div class="seg" role="tablist"><button role="tab" aria-selected="true" data-m="new">New here</button><button role="tab" aria-selected="false" data-m="old">I have an account</button></div>
    ${S.cfg.google ? '<div id="gbtn" class="center"></div>' : ''}
    ${S.cfg.email ? `<div id="em" class="stack s8"><label for="email" style="margin:0">Email</label><input class="field" id="email" type="email" autocomplete="email" placeholder="you@example.com"><button class="btn btn-secondary" id="emgo">${ic('mail')}Email me a code</button></div>` : ''}
    ${S.cfg.google || S.cfg.email ? '<div class="or">or use a nickname</div>' : ''}
    <form id="pw" class="stack" autocomplete="on">
      <div><label for="nick">Nickname</label><input class="field" id="nick" autocomplete="username" maxlength="20" placeholder="Captain Couch" required><p class="hint" id="nhint">Shown on the leaderboard instead of your real name.</p></div>
      <div><label for="pass">Password</label><input class="field" id="pass" type="password" autocomplete="new-password" minlength="8" placeholder="8 or more characters" required></div>
      <div id="pass2row"><label for="pass2">Type your password again</label><input class="field" id="pass2" type="password" autocomplete="new-password" minlength="8" placeholder="The same password" required></div>
      <p class="err" id="werr" role="alert"></p>
    <label class="check" id="adultrow"><input type="checkbox" id="adult"><span>I’m 18 or over and I agree to the <a href="/terms.html">Terms</a> and <a href="/privacy.html">Privacy policy</a>.</span></label>
      <button class="btn btn-primary block" id="pwgo">Create account</button>
    </form>
    <p class="foot">@sofamoney.official · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></p>
  </section></div>`;
  const ed = $('#ed .eddie'), bub = $('.auth-brand .bubble'), talk = h => say(bub, h, $('#ed .eddie'));
  const err = t => { $('#werr').textContent = t || ''; if (t) mood(ed, 'petty', 2200); };
  const adult = () => $('#adult').checked;
  const MEET = { EUR: 'Ruler of lost coins in Europe.', GBP: 'At your service. Jolly good to meet you!', USD: 'Howdy, partner!', CAD: 'Reporting for duty. Headphones on, eh!', SAR: 'Ahlan wa sahlan! Welcome!' };
  const order = Object.keys(MASCOTS); let mi = 0;
  movable($('#ed'), ed, () => {
    mi = (mi + 1) % order.length; const c = order[mi];
    $('#ed').innerHTML = eddie('happy', c); $('#ed').setAttribute('aria-label', `Move ${MASCOTS[c][0]}`);
    talk(`I’m <b>${MASCOTS[c][0]}</b>! ${MEET[c]} Tap me again to meet the others.`);
  });
  bub.onclick = () => bub._say?.skip?.();
  $$('.seg button', app).forEach(b => b.onclick = () => {
    mode = b.dataset.m; $$('.seg button', app).forEach(x => x.setAttribute('aria-selected', x === b)); err();
    const n = mode === 'new';
    $('#ah').textContent = n ? 'Create your account' : 'Welcome back'; $('#asub').textContent = n ? 'Free to start. No bank details, ever.' : 'Sign in to pick up where you left off.';
    $('#pwgo').textContent = n ? 'Create account' : 'Sign in'; $('#pass').autocomplete = n ? 'new-password' : 'current-password';
    $('#adultrow').hidden = !n; $('#nhint').hidden = !n; $('#pass2row').hidden = !n; $('#pass2').required = n; talk(hi[mode]);
  });
  $('#pw').onsubmit = async e => {
    e.preventDefault(); err();
    if (mode === 'new' && $('#pass').value !== $('#pass2').value) return err('The two passwords don’t match. Type them again.');
    if (mode === 'new' && !adult()) return err('Tick the box to say you are 18 or over.');
    const btn = $('#pwgo'); busy(btn, true);
    try { signedIn(await api(mode === 'new' ? 'signup' : 'login', { nick: $('#nick').value, password: $('#pass').value, adult: adult() })); }
    catch (x) { err(x.message); busy(btn, false); }
  };
  if (S.cfg.email) $('#emgo').onclick = async () => {
    err(); const email = $('#email').value.trim(), btn = $('#emgo'); busy(btn, true);
    try {
      await api('email-start', { email });
      $('#em').innerHTML = `<p class="muted">We sent a 6-digit code to <b>${esc(email)}</b>. It works for 10 minutes.</p><label for="code" style="margin:0">Code</label>
        <input class="field tnum" id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><button class="btn btn-primary" id="codego">Sign in</button>`;
      $('#codego').onclick = async () => {
        const b = $('#codego'); busy(b, true); err();
        try { signedIn(await api('email-verify', { email, code: $('#code').value, adult: adult() })); } catch (x) { err(x.message); busy(b, false); }
      };
    } catch (x) { err(x.message); busy(btn, false); }
  };
  if (store.get('sm_had')) $('[data-m=old]', app).click(); else setTimeout(() => talk(hi.new), 450);
  if (S.cfg.google) googleButton($('#gbtn'), async cred => { err(); try { signedIn(await api('google', { credential: cred, adult: adult() })); } catch (x) { err(x.message); } });
};
function googleButton(el, cb) {
  const draw = () => { google.accounts.id.initialize({ client_id: S.cfg.google, callback: r => cb(r.credential) }); google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 320 }); };
  if (window.google?.accounts) return draw();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = draw; document.head.appendChild(s);
}

const SPOT_LINES = {
  Wardrobe: 'The wardrobe. Clothes you never wear could be cash on Vinted. Let’s check.',
  Garage: 'The garage! Tools and bikes sell fast. One photo and I’ll tell you what they’re worth.',
  Attic: 'The attic? That’s where the treasure sleeps. Old toys, records, games. I’ll price it all.',
  'Under the bed': 'Under the bed? Brave. Who knows what’s hiding down there. Let’s find out.',
  'Kids’ room': 'The kids’ room! Outgrown toys, games and Lego sell really well.',
  'Kitchen drawers': 'The kitchen drawers. Old phones and chargers hide there. Some are worth more than you think.',
  'Living room': 'The living room. Old consoles, DVDs and decor. Let’s see what’s worth money.',
  'Spare room': 'The spare room, also known as the room of everything. Perfect for one big scan.',
  'Junk drawer': 'The junk drawer! Old phones, cables, watches. Tiny things, real money.',
  'Under the stairs': 'Under the stairs? A classic hiding spot. Hoovers, games, boxes of who knows what.',
  Shed: 'The shed! Garden tools and old bikes. Someone out there wants them.',
  Basement: 'The basement. Boxes nobody has opened in years. My favourite kind.',
  'Hall cupboard': 'The hall cupboard! Coats, bags and boots. Some brands sell fast.',
  Bookshelf: 'The bookshelf. Old books, games and DVDs add up quickly.',
  Office: 'The office. Old laptops, monitors and keyboards are worth more than you think.',
  'Toy box': 'The toy box! Old toys can be collectors’ items. Let’s check.',
  Bathroom: 'The bathroom? Unused gadgets like hair dryers and shavers sell too.',
  'Utility room': 'The utility room. Old appliances and gadgets hide in there.',
  Car: 'The car? Chargers, sat navs, car seats. It all sells.',
  'Storage unit': 'A storage unit! You’re paying to keep stuff. Let’s turn it into money instead.',
};
// guess amounts scale with the currency so they mean the same everywhere
const WORTH = () => { const k = CUR() === 'SAR' ? 4 : 1, e = v => eur(v * k); return [
  ['u100', `Under ${e(100)}`, `Under ${e(100)}? I bet it’s more. People always guess low. Let’s scan and see.`],
  ['u500', `${e(100)} to ${e(500)}`, `${e(100)} to ${e(500)}. A nice weekend away! A room scan will tell you for real.`],
  ['u1k', `${e(500)} to ${e(1000)}`, `Up to ${e(1000)}? That’s a new phone sitting in your cupboards. Let’s find it.`],
  ['u5k', `${e(1000)} to ${e(5000)}`, 'Thousands? Now we’re talking royal money. I’ll price every single thing.'],
  ['o5k', `Over ${e(5000)}`, `Over ${e(5000)}?! You might be richer than me. And I’m made of gold.`],
  ['idk', 'No idea', 'No idea is fine. That’s my job. A room scan puts a price on each thing.'],
]; };
// a first guess from the phone's language settings (en-GB -> GB); people can change it
const guessCountry = () => { const r = (navigator.language || '').split('-')[1]?.toUpperCase(); return COUNTRY_LIST.some(c => c[0] === r) ? r : 'IE'; };
const GOLD_PERKS = [['scan', 'AI scans', 'Point at a room or an item and see what it’s worth'], ['tag', 'AI listings', 'Photos, the ad and a fair price, written for you'],
  ['sparkles', 'Plenty each month', 'Scans and listings share one monthly allowance'], ['credit-card', 'Unlimited subscriptions', 'Free plan tracks 5'],
  ['zap', 'Double XP', 'Climb the leaderboard twice as fast'], ['palette', 'All themes and name styles', 'Yours for good']];

// ---------- onboarding (new accounts, once): King Eddie asks questions and says how Sofa Money helps ----------
function onboarding() {
  S.onb = true;
  const m = S.me, ans = { theme: m.style.theme, focus: m.prefs.focus || 'both', goal: '', target: '', sound: m.prefs.sound !== false, haptics: m.prefs.haptics !== false, missions: m.prefs.missions !== false,
    plans: {}, spots: [], ownSpots: [], worth: '', sold: '', where: [], subs: [], addSubs: true, forgot: '', gold: '', last: '', country: m.prefs.country || guessCountry() };
  let step = 0, leaving = false, rt;
  const el = document.createElement('div'); el.className = 'onb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Welcome to Sofa Money');
  document.body.appendChild(el); document.body.classList.add('locked');
  el.innerHTML = `<div class="onb-top"><div class="onb-prog" role="progressbar" aria-label="Questions" aria-valuemin="1"><i></i></div><button class="btn skip-big" data-skip>Skip ${ic('chevron-right')}</button></div>
    <div class="onb-eddie"><div class="eddie-sky"><div class="eddie-fly"><button class="eddie-btn" aria-label="Move ${mascot()[0]}">${eddie()}</button></div><i class="eddie-shadow"></i><i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i></div>${bubble()}</div>
    <div class="onb-body"></div><div class="onb-foot"></div>`;
  let ed = $('.eddie', el); const bub = $('.bubble', el), talk = h => say(bub, h, ed), reply = h => say(bub, h, ed, `<span class="bq">${steps[step].q()}</span>`);
  movable($('.eddie-btn', el), ed);
  bub.onclick = () => bub._say?.skip?.();
  const choice = (key, v, icon, t, d) => `<button class="choice ${ans[key] === v ? 'on' : ''}" data-k="${key}" data-v="${v}" aria-pressed="${ans[key] === v}"><span class="tile-ic brand">${ic(icon)}</span><span><b>${t}</b>${d ? `<span>${d}</span>` : ''}</span></button>`;
  const chips = (key, list) => `<div class="row wrap gap8 chips">${list.map(t => `<button class="chip ${ans[key].includes(t) ? 'on' : ''}" data-mk="${key}" data-v="${esc(t)}" aria-pressed="${ans[key].includes(t)}">${esc(t)}</button>`).join('')}</div>`;
  const svc = n => services().find(x => x.name === n), planOf = n => { const s = svc(n); return s.plans[ans.plans[n] ?? s.popular]; };
  const yearly = () => ans.subs.filter(svc).reduce((t, n) => { const p = planOf(n); return t + p.price * PER[p.cycle]; }, 0);
  const first = a => esc(a[0].toLowerCase());
  const steps = [
    { q: () => `Hi ${esc(m.nick)}! I’m <b>${mascot()[0]}</b>, ruler of lost coins. Let me ask you a few quick questions, then I’ll set Sofa Money up for you.`,
      body: () => `<div class="onb-art"><div class="row">${ic('scan')}<span>Scan a room. I spot what’s worth selling.</span></div>
        <div class="row">${ic('credit-card')}<span>Track subscriptions and cut the ones you don’t use.</span></div>
        <div class="row">${ic('piggy-bank')}<span>Save towards goals and level up as you go.</span></div></div>` },
    { q: () => 'First things first. Where does stuff pile up in your home?', body: () => `${chips('spots', [...Object.keys(SPOT_LINES), ...ans.ownSpots])}
        <div class="row gap8 own-spot"><input class="field" id="ospot" maxlength="30" placeholder="Somewhere else? Type it here" aria-label="Another place stuff hides"><button class="btn btn-secondary" id="ospotadd">${ic('plus')}Add</button></div>
        <p class="small muted">Pick as many as you like.</p>`,
      react: () => !ans.spots.length ? 'Nowhere? A tidy one. I’ll believe it when I scan it.' : ans.spots.includes(ans.last) ? SPOT_LINES[ans.last] || `The ${esc(ans.last.toLowerCase())}? Nobody ever checks there. One photo and I’ll price it all.` : `${ans.spots.length} spot${ans.spots.length > 1 ? 's' : ''} to check. One photo each and I’ll price what I see.` },
    { q: () => 'Where do you live? I’ll use your money and your prices.', body: () => `<div class="flags">${COUNTRY_LIST.map(([c, n, f]) => `<button class="flag-chip ${ans.country === c ? 'on' : ''}" data-country="${c}" aria-pressed="${ans.country === c}"><span class="flag" aria-hidden="true">${f}</span>${n}</button>`).join('')}</div>`,
      react: () => { const c = COUNTRY_LIST.find(x => x[0] === ans.country); return c ? `${c[2]} ${c[1]}! Here I’m <b>${mascot()[0]}</b>. I’ll show everything in ${curSym()} and use prices from there.` : ''; } },
    { q: () => 'Guess what all the stuff you don’t use is worth.', body: () => `<div class="stack s8">${WORTH().map(([v, t]) => choice('worth', v, v === 'idk' ? 'circle-help' : 'coins', t)).join('')}</div>`,
      react: () => WORTH().find(x => x[0] === ans.worth)?.[2] },
    { q: () => 'Ever sold anything online?', body: () => `<div class="stack s8">${choice('sold', 'lots', 'trophy', 'Yes, loads', 'I’m a pro')}${choice('sold', 'few', 'tag', 'A few times', 'Now and then')}${choice('sold', 'once', 'star', 'Once', 'It went OK')}${choice('sold', 'friends', 'users', 'Only to friends or family', 'Never online')}${choice('sold', 'never', 'sparkles', 'Never', 'Show me how')}</div>`,
      react: () => ({ lots: 'A pro! Then you know the boring part is writing listings. I do that for you, and eBay posts go up in one tap.', few: 'Nice. I’ll make the next one faster: I write the listing and suggest a fair price.', once: 'One down! The second one is easier with me. I write the ad, you take the photo.', friends: 'Selling online reaches way more buyers. I’ll write the ad and you post it.', never: 'Easy. I write the listing, suggest a fair price and help you post it.' })[ans.sold] },
    { q: () => 'Where would you sell your stuff?', body: () => `${chips('where', ['eBay', 'Vinted', 'Facebook Marketplace', 'Depop', 'DoneDeal', 'Adverts', 'Car boot sale', 'Not sure yet'])}<p class="small muted">Pick as many as you like.</p>`,
      react: () => !ans.where.length ? '' : ans.last === 'Car boot sale' && ans.where.includes(ans.last) ? 'Old school! I’ll still price everything first, so nobody lowballs you.' : ans.where.includes('eBay') ? 'eBay posts go straight from the app. For the others, I copy the text and photos for you.' : ans.where.includes('Not sure yet') ? 'No stress. I’ll show you your options when you sell.' : 'I’ll copy your listing and photos, then open the app for you. One tap.' },
    { q: () => 'Which of these do you pay for?', body: () => `${chips('subs', services().map(s => s.name))}<div class="plan-picks" id="picks"></div><p class="sub-total" aria-live="polite"></p><p class="small muted">Typical prices for ${esc(country()[1])}. Prices change, so check yours and edit them any time.</p>
        <label class="check"><input type="checkbox" id="oadd" ${ans.addSubs ? 'checked' : ''}><span>Add them to my list. I can fix prices and dates later.</span></label>`,
      react: () => ans.subs.length ? `That’s about <b>${eur(yearly())}</b> a year. I’ll remind you before each one renews.` : 'None? A free spirit. Or you forgot some. I’m watching you.' },
    { q: () => 'Ever paid for a subscription you forgot about?', body: () => `<div class="stack s8">${choice('forgot', 'yes', 'triangle-alert', 'Yes, oops')}${choice('forgot', 'trial', 'clock', 'A free trial that kept charging')}${choice('forgot', 'lots', 'flame', 'More than once')}${choice('forgot', 'maybe', 'circle-help', 'Maybe?')}${choice('forgot', 'no', 'shield-check', 'Never')}</div>`,
      react: () => ({ yes: 'Happens to the best of us. Even kings. I’ll warn you before a renewal so it never sneaks up again.', trial: 'The sneaky free trial! Add it and I’ll remind you before it starts charging.', lots: 'Ouch. From now on, I’ll warn you days before every renewal.', maybe: 'Let’s find out. Add your subscriptions and I’ll show the yearly total.', no: 'Impressive. I’ll still keep an eye on them for you.' })[ans.forgot] },
    { q: () => 'Saving for something? Name it and set a target.', body: () => `<div><label for="og">Goal</label><input class="field" id="og" maxlength="50" placeholder="e.g. Weekend away" value="${esc(ans.goal)}"></div>
        <div><label for="ot">Target</label><div class="prefix"><input class="field" id="ot" type="number" inputmode="decimal" min="1" step="1" placeholder="300" value="${esc(ans.target)}"></div></div>
        <div class="row wrap gap8">${['New phone', 'Weekend away', 'Christmas', 'Rainy day fund', 'Concert tickets', 'New trainers', 'Car', 'Gaming setup', 'Holiday'].map(t => `<button class="chip" data-g="${t}">${t}</button>`).join('')}</div>`,
      react: () => ans.goal.trim().length >= 2 ? `${esc(ans.goal.trim())}! Love it. Every sale you make can go towards it.` : '' },
    { q: () => 'What should we do first?', body: () => `<div class="stack s8">${choice('focus', 'stuff', 'scan', 'Find money in my stuff', 'Scan a room and see what it could sell for')}${choice('focus', 'subs', 'scissors', 'Cut my subscriptions', 'See what you pay every year, and what to drop')}${choice('focus', 'sell', 'tag', 'Sell something now', 'Snap one item and I’ll write the ad')}${choice('focus', 'board', 'trophy', 'Climb the leaderboard', 'Sell, earn XP and chase the crown')}${choice('focus', 'both', 'sparkles', 'All of it', 'Show me everything')}</div>`,
      react: () => ({ stuff: 'Scanning first. I’ll take you to the camera at the end.', subs: 'Subscriptions first. Let’s cut the waste.', sell: 'Straight to selling! I’ll open the camera for you.', board: 'A competitor! I’ll show you the leaderboard at the end.', both: 'Everything? A coin after my own heart.' })[ans.focus] },
    { q: () => 'See the leaderboard? Every real sale earns XP. Climb the board and the top 3 each week get my crown.', body: () => `<div class="onb-art"><div class="row">${ic('tag')}<span>Sell something: 1 XP for every €1 of checked sales.</span></div>
        <div class="row">${ic('target')}<span>Missions and streaks give bonus XP every day.</span></div>
        <div class="row">${ic('trophy')}<span>Weekly board resets every Monday. Top 3 get a crown.</span></div>
        <div class="row">${ic('users')}<span>Find it any time: tap the trophy at the top of Home.</span></div></div>` },
    { q: () => `Want the royal treatment? That’s <b>Sofa Gold</b>${S.cfg.goldPrice ? `, ${esc(S.cfg.goldPrice)}` : ''}. Try it free for a day first.`, body: () => `<div class="card list plan" style="padding:4px 18px">
        ${GOLD_PERKS.map(([i, t, d]) => `<div class="li">${ic(i)}<div class="grow"><div class="t">${t}</div><div class="s">${d}</div></div></div>`).join('')}</div>
        <div class="stack s8 mt12">${choice('gold', 'yes', 'crown', 'Show me Gold at the end', 'Try it free for 1 day with Google')}${choice('gold', 'later', 'clock', 'Maybe later', 'Profile, then Membership, any time')}</div>`,
      react: () => ({ yes: 'Excellent taste. I’ll show you Gold when we’re done.', later: 'No problem. It’s in Profile, under Membership, whenever you want it.' })[ans.gold] },
    { q: () => 'Light or dark? Pick my throne room.', body: () => `<div class="stack s8">${choice('theme', 'light', 'sun', 'Light', 'Clean and bright')}${choice('theme', 'dark', 'moon', 'Dark', 'Easy on the eyes at night')}${choice('theme', 'auto', 'smartphone', 'Follow my phone', 'Switches when your phone does')}</div>
        <p class="small muted">Gold members also get Champagne, Midnight and more themes.</p>`,
      react: () => ({ light: 'Bright! Makes my gold shine.', dark: 'Ooh, moody. I look great in the dark.', auto: 'Fancy. I’ll follow your phone.' })[ans.theme] },
    { q: () => 'Sounds and buzzes? I make soft clicks, and a chime when you find money. Turn off silent mode on your phone to hear me!', body: () => `<div class="card list" style="padding:4px 18px">${FEEL.map(([k, t, d]) => swRow(k, t, d, ans[k])).join('')}${swRow('missions', 'Daily missions', 'Small tasks on Home that earn XP', ans.missions)}</div>
        <p class="small muted">You can change these any time in Profile, under Look and feel.</p>`,
      react: () => ans.sound ? 'Hear that? That’s the sound of money.' : 'Silent mode. Very sneaky.' },
    { q: () => `You’re all set, ${esc(m.nick)}! Here’s your plan. Let’s go find some money.`, mood: 'wow',
      body: () => `<div class="card list plan" style="padding:4px 18px">
        <div class="li">${ic('scan')}<div class="grow"><div class="t">Scan ${ans.spots.length ? `the ${first(ans.spots)}` : 'a room'}</div><div class="s">One photo, a price for every thing</div></div></div>
        <div class="li">${ic('credit-card')}<div class="grow"><div class="t">${ans.subs.length ? `${ans.subs.length} subscription${ans.subs.length > 1 ? 's' : ''}, about ${eur(yearly())} a year` : 'Track your subscriptions'}</div><div class="s">Reminders before each renewal</div></div></div>
        <div class="li">${ic('piggy-bank')}<div class="grow"><div class="t">${ans.goal.trim().length >= 2 && +ans.target >= 1 ? `${esc(ans.goal.trim())}: ${eur(+ans.target)}` : 'Set a goal when you’re ready'}</div><div class="s">Your sales can go towards it</div></div></div></div>` },
  ];
  const close = () => { el.remove(); if (!$('.sheet-bg')) document.body.classList.remove('locked'); };
  const nextDate = c => { const d = new Date(); if (c === 'year') d.setFullYear(d.getFullYear() + 1); else if (c === 'week') d.setDate(d.getDate() + 7); else d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 10); };
  const save = async (finish) => {
    try {
      if (finish && ans.theme !== S.me.style.theme) await api('style', { style: { ...S.me.style, theme: ans.theme } });
      if (finish && ans.goal.trim().length >= 2 && +ans.target >= 1) await api('goal-save', { goal: { name: ans.goal, target: +ans.target } });
      if (finish && ans.addSubs) for (const n of ans.subs) {
        const s = svc(n); if (!s) continue;
        const p = planOf(n), name = s.plans.length > 1 ? `${n} ${p.name}`.slice(0, 60) : n;
        try { await api('sub-save', { sub: { name, cat: s.cat, amount: p.price, cycle: p.cycle, next: nextDate(p.cycle), remind: 3 } }); } catch { break; }   // stops at the free-plan limit
      }
      await api('prefs', { prefs: { onboarded: true, country: ans.country, focus: ans.focus, sound: ans.sound, haptics: ans.haptics, missions: ans.missions } });
    } catch (x) { toast(x.message, 'err'); }
    close(); applyTheme();
    if (finish) { toast(`You’re all set, ${S.me.nick}`); go(ans.focus === 'subs' ? 'subs' : ans.focus === 'stuff' || ans.focus === 'sell' ? 'scan' : ans.focus === 'board' ? 'board' : 'home'); if (ans.gold === 'yes' && !S.me.gold) setTimeout(planSheet, 600); } else rerender();
  };
  // money and the mascot follow the chosen country straight away
  const setCountry = c => {
    const was = mascot()[0];
    ans.country = m.prefs.country = c; curVars();
    $$('[data-country]', el).forEach(x => { x.classList.toggle('on', x.dataset.country === c); x.setAttribute('aria-pressed', x.dataset.country === c); });
    if (mascot()[0] !== was) { const eb = $('.eddie-btn', el); eb.innerHTML = eddie(); eb.setAttribute('aria-label', `Move ${mascot()[0]}`); ed = $('.eddie', el); whirl(ed); }
  };
  const react = (now) => { clearTimeout(rt); const f = () => { const r = steps[step].react?.(); if (r) reply(r); }; if (now) f(); else rt = setTimeout(f, 450); };
  const CYC = { week: 'wk', month: 'mo', year: 'yr' };
  const picks = () => {
    const box = $('#picks', el); if (!box) return;
    box.innerHTML = ans.subs.filter(n => svc(n)?.plans.length > 1).map(n => { const s = svc(n), on = ans.plans[n] ?? s.popular;
      return `<label class="plan-pick"><span>${esc(n)}</span><select class="field" data-planof="${esc(n)}">${s.plans.map((p, i) => `<option value="${i}" ${i === on ? 'selected' : ''}>${esc(p.name)} · ${eurc(p.price)}/${CYC[p.cycle]}</option>`).join('')}</select></label>`; }).join('');
    $$('[data-planof]', box).forEach(x => x.onchange = () => { ans.plans[x.dataset.planof] = +x.value; total(); react(); });
  };
  const total = () => { const t = $('.sub-total', el); if (t) t.innerHTML = ans.subs.length ? `About <b>${eur(yearly())}</b> a year` : ''; };
  const draw = () => {
    const s = steps[step], last = step === steps.length - 1;
    $('.onb-prog', el).style.setProperty('--p', (step + 1) / steps.length); $('.onb-prog', el).setAttribute('aria-valuemax', steps.length); $('.onb-prog', el).setAttribute('aria-valuenow', step + 1);
    $('.onb-body', el).innerHTML = s.body(); total();
    $('.onb-foot', el).innerHTML = `${step ? `<button class="btn btn-secondary" data-back>${ic('chevron-left')}Back</button>` : ''}<button class="btn btn-primary" data-next>${last ? 'Start finding money' : step ? 'Next' : 'Let’s go'}</button>`;
    $('[data-skip]', el).hidden = last;
    mood(ed, s.mood || 'happy'); if (s.mood === 'wow') { whirl(ed); celebrate(true); }
    talk(s.q());
    $$('[data-k]', el).forEach(b => b.onclick = () => {
      ans[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'theme') applyTheme(b.dataset.v, false);
      $$(`[data-k="${b.dataset.k}"]`, el).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      FX.play('pop', 2); react(true);
    });
    picks();
    $$('[data-mk]', el).forEach(b => b.onclick = () => {
      const a = ans[b.dataset.mk], v = b.dataset.v, on = !a.includes(v);
      if (on) a.push(v); else a.splice(a.indexOf(v), 1);
      ans.last = on ? v : a[a.length - 1] || '';
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); FX.play(on ? 'pop' : 'tick', a.length); if (b.dataset.mk === 'subs') picks(); total(); react();
    });
    if ($('#oadd', el)) $('#oadd', el).onchange = e => { ans.addSubs = e.target.checked; };
    if ($('[data-country]', el) && m.prefs.country !== ans.country) setCountry(ans.country);   // reaching the question applies the guess
    $$('[data-country]', el).forEach(b => b.onclick = () => {
      setCountry(b.dataset.country); FX.play('pop', 2); react(true);
    });
    const addSpot = () => {
      const v = $('#ospot', el).value.trim().replace(/\s+/g, ' ');
      if (v.length < 2) return;
      const name = v[0].toUpperCase() + v.slice(1);
      if (!ans.ownSpots.includes(name) && !SPOT_LINES[name]) ans.ownSpots.push(name);
      if (!ans.spots.includes(name)) ans.spots.push(name);
      ans.last = name; draw(); react(true);
    };
    if ($('#ospotadd', el)) { $('#ospotadd', el).onclick = addSpot; $('#ospot', el).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addSpot(); } }; }
    $$('[data-o]', el).forEach(i => i.onchange = () => { ans[i.dataset.o] = i.checked; if (i.dataset.o !== 'missions') setFeel(i.dataset.o, i.checked); if (i.dataset.o === 'sound') react(true); });
    $$('[data-g]', el).forEach(b => b.onclick = () => { $('#og', el).value = b.dataset.g; ans.goal = b.dataset.g; $('#ot', el).focus(); react(true); });
    if ($('#og', el)) $('#og', el).oninput = () => { ans.goal = $('#og', el).value; react(); };
    const keep = () => { if ($('#og', el)) { ans.goal = $('#og', el).value; ans.target = $('#ot', el).value; } };
    if ($('[data-back]', el)) $('[data-back]', el).onclick = () => { keep(); step--; draw(); };
    $('[data-next]', el).onclick = e => { keep(); if (!last) { step++; draw(); } else { busy(e.currentTarget, true); save(true); } };
    $('[data-next]', el).focus({ preventScroll: true });
  };
  $('[data-skip]', el).onclick = async e => {
    if (leaving) return; leaving = true; busy(e.currentTarget, true); clearTimeout(rt); applyTheme(S.me.style.theme, false);
    mood(ed, 'petty'); await talk('Fine. Skip me. I’m only royalty.'); if (!reduced()) await new Promise(r => setTimeout(r, 700));
    save(false);
  };
  draw();
}

// ---------- Home ----------
const ACT_ROW = a => `<span class="tile-ic sm">${ic(ACT_IC[a.type] || 'sparkles')}</span><div class="grow" style="min-width:0"><div class="t ellipsis" style="font-weight:550">${esc(a.text)}</div><div class="s">${ago(a.at)}</div></div>${a.amount != null ? `<div class="v ${GAIN.includes(a.type) ? 'pos' : ''}">${a.type === 'withdraw' ? '−' + eurc(-a.amount) : eurc(a.amount)}${a.type === 'sub' || a.type === 'cancel' ? '<small>a year</small>' : ''}</div>` : ''}`;
// Sofa Gold as a bank-card style tile; tapping it opens the Gold sheet
const goldCard = m => `<button class="gold-card" data-plan aria-label="Sofa Gold"><span class="gc-top"><span class="gc-logo">${ic('crown')}SOFA GOLD</span><i class="gc-chip"></i></span>
  <span class="gc-mid">${m.gold ? `${m.aiLeft} of ${m.aiMax} AI uses left` : m.trialUsed ? 'AI scans and listings, €4.99 a month' : 'Try it free for a day'}</span>
  <span class="gc-bot"><span>${esc(m.nick)}</span><span>${m.gold ? (m.goldTrial ? 'FREE DAY' : 'MEMBER') : 'TAP TO JOIN'}</span></span></button>`;
// search My Stuff and subscriptions by name
function findSheet() {
  const el = sheet(`${sheetHead('Search')}<input class="field" id="fq" type="search" placeholder="Search your stuff and subscriptions" aria-label="Search" autocomplete="off"><div class="list mt12" id="fr"></div>`);
  const q = $('#fq', el), out = $('#fr', el);
  const draw = () => {
    const t = q.value.trim().toLowerCase();
    if (!t) { out.innerHTML = '<p class="muted small">Type a name, like “guitar” or “Netflix”.</p>'; return; }
    const items = S.me.items.filter(x => x.name.toLowerCase().includes(t)).slice(0, 8), subs = S.me.subs.filter(x => x.name.toLowerCase().includes(t)).slice(0, 8);
    out.innerHTML = items.map(x => `<button class="li" data-fi="${x.id}"><span class="tile-ic sm">${ic('package')}</span><div class="grow t ellipsis">${esc(x.name)}</div><div class="v">${eur(x.status === 'sold' ? x.soldFor : x.typical)}</div></button>`).join('')
      + subs.map(x => `<button class="li" data-fs="${x.id}"><span class="tile-ic sm">${ic('credit-card')}</span><div class="grow t ellipsis">${esc(x.name)}</div><div class="v">${eurc(x.amount)}</div></button>`).join('')
      || '<p class="muted small">Nothing found.</p>';
    $$('[data-fi]', out).forEach(b => b.onclick = () => { el.close(true); itemSheet(b.dataset.fi); });
    $$('[data-fs]', out).forEach(b => b.onclick = () => { el.close(true); subSheet(S.me.subs.find(x => x.id === b.dataset.fs)); });
  };
  q.oninput = draw; draw(); setTimeout(() => q.focus(), 50);
}
V.home = () => {
  const m = S.me, s = m.money, g = m.goals.find(x => !x.done), soon = dueSoon(), up = liveSubs().slice(0, 2), acts = m.activity.slice(0, 10), room = m.rooms[0];
  const found = s.found, pct = g ? g.saved / g.target : 0;
  app.innerHTML = `
  <header class="topbar"><a class="avatar" href="#me" aria-label="Profile">${avatarIn(m)}</a>
    <button class="search-pill" id="find">${ic('search')}<span>Search your stuff</span></button>
    <a class="round-btn" href="#board" aria-label="Leaderboard">${ic('trophy')}</a>
    <a class="round-btn" href="#level" aria-label="${m.streak.count}-day streak">${ic('flame')}<small class="tnum">${m.streak.count}</small></a></header>
  ${soon.length ? `<div class="banner" style="margin-bottom:16px">${ic('bell-ring')}<div class="grow"><b>${esc(soon[0].name)} renews ${inDays(daysTo(soon[0].due))}</b><div class="small muted">${eurc(soon[0].amount)} ${CYCLE[soon[0].cycle]}. Still using it?</div></div><button class="btn btn-secondary sm" data-sub="${soon[0].id}">Review</button></div>` : ''}
  <div class="dash">
    <div class="stack s16">
      <section class="rhero" aria-label="Money found">
        <button class="eddie-btn mini rh-eddie" id="hed" aria-label="${mascot()[0]} says hi">${eddie()}</button>
        <p class="rh-label">Money found · ${CUR()}</p>
        <div class="rh-num" data-count="found" data-fmt="big" data-to="${found}">${bigEur(found)}</div>
        <button class="rh-pill" id="rhmore" aria-expanded="false">Breakdown</button>
        <div class="hero-rows" id="rhrows" hidden>
          <div><span>${ic('package')}Your stuff</span><b>${eur(s.stuff.typical)}</b></div>
          <div><span>${ic('tag')}Sold</span><b>${eur(s.stuff.sold)}</b></div>
          <div><span>${ic('scissors')}Saved a year</span><b>${eur(s.subs.saved)}</b></div>
        </div>
        ${found ? '' : '<p class="rh-sub">Nothing yet. Scan a room or add a subscription to start.</p>'}
      </section>
      <nav class="qacts" aria-label="Quick actions">
        <a href="#scan"><span>${ic('scan')}</span>Scan</a><a href="#stuff"><span>${ic('tag')}</span>Sell</a>
        <button data-newsub><span>${ic('plus')}</span>Add sub</button><a href="#goals"><span>${ic('piggy-bank')}</span>Goals</a></nav>
      <section class="card acts-card">
        ${acts.length ? `<div class="list">${acts.map((a, i) => `<div class="li${i > 2 ? ' more' : ''}"${i > 2 ? ' hidden' : ''}>${ACT_ROW(a)}</div>`).join('')}</div>${acts.length > 3 ? '<button class="show-all" id="allacts">Show all</button>' : ''}`
          : '<p class="muted small">Your scans, saves and sales will show up here.</p>'}</section>
      ${starterCard()}
      ${goldCard(m)}
      <a class="card li" href="#board" style="border:1px solid var(--border);padding:16px 18px"><span class="tile-ic gold">${ic('trophy')}</span><div class="grow"><div class="t">Leaderboard</div><div class="s">${num(m.weekXp)} XP this week${m.crown ? ` · #${m.crown}` : ' · Top 3 get a crown'}</div></div>${ic('chevron-right', 'chev')}</a>
      ${g ? `<section class="card"><div class="card-h"><h3>Current goal</h3><a href="#goals">All goals${ic('chevron-right', 'sm')}</a></div>
        <div class="row">${ring(pct, false)}<div class="grow"><b>${esc(g.name)}</b><p class="small muted mt4"><b class="tnum" style="color:var(--text)">${eurc(g.saved)}</b> of ${eurc(g.target)} · ${eurc(g.target - g.saved)} to go</p></div>
        <button class="btn btn-primary sm" data-dep="${g.id}">${ic('plus')}Add</button></div></section>`
      : `<section class="card"><div class="row"><span class="tile-ic gold">${ic('piggy-bank')}</span><div class="grow"><b>Set a savings goal</b><p class="small muted">Give the money you find a job to do.</p></div><button class="btn btn-secondary sm" data-newgoal>New goal</button></div></section>`}
      <section class="card"><div class="card-h"><h3>Coming up</h3><a href="#subs">Subscriptions${ic('chevron-right', 'sm')}</a></div>
        ${up.length ? `<div class="list">${up.map(subRow).join('')}</div>` : `<p class="muted small">Add your subscriptions to see what renews next.</p><button class="btn btn-secondary sm mt12" data-newsub>${ic('plus')}Add a subscription</button>`}</section>
    </div>
    <div class="stack s16">
      ${m.prefs.missions ? `<section class="card"><div class="card-h"><h3>Today’s missions</h3><a href="#level">Level Up${ic('chevron-right', 'sm')}</a></div>${missionsHtml(3)}${checkinRow()}</section>` : ''}
      ${room ? `<a class="card li" href="#stuff" style="border:1px solid var(--border);padding:16px 18px"><span class="tile-ic brand">${ic('armchair')}</span><div class="grow"><div class="t">Last room scan</div><div class="s">${room.count} thing${room.count === 1 ? '' : 's'} · about ${eur(room.typical)} · ${ago(room.at)}</div></div>${ic('chevron-right', 'chev')}</a>` : ''}
    </div>
  </div>`;
  $('#find').onclick = findSheet;
  $('#rhmore').onclick = e => { const r = $('#rhrows'), open = r.hidden; r.hidden = !open; e.currentTarget.setAttribute('aria-expanded', open); e.currentTarget.textContent = open ? 'Hide' : 'Breakdown'; };
  if ($('#allacts')) $('#allacts').onclick = e => { const more = $$('.acts-card .more', app), open = more[0].hidden; more.forEach(x => { x.hidden = !open; }); e.currentTarget.textContent = open ? 'Show less' : 'Show all'; };
  wireCommon();
};
// the "get set up" list: creating the account already counts, so it never starts at zero
function starterCard() {
  const m = S.me, steps = [['Create your account', true, 'circle-user-round', ''], ['Scan a room', m.rooms.length > 0, 'scan', 'href="#scan"'], ['Save something to My Stuff', m.items.length > 0, 'package', 'data-additem'],
    ['Add a subscription', m.subs.length > 0, 'credit-card', 'data-newsub'], ['Set a savings goal', m.goals.length > 0, 'piggy-bank', 'data-newgoal']];
  const done = steps.filter(x => x[1]).length, next = steps.findIndex(x => !x[1]);
  if (next < 0) return '';
  return `<section class="card starter"><div class="card-h"><h3>Get set up</h3><span class="pill brand">${done} of ${steps.length} done</span></div>
    <div class="meter" role="progressbar" aria-label="Setup progress" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${steps.length}"><i data-w="${done / steps.length * 100}"></i></div>
    <div class="list mt8">${steps.map(([t, ok, icon, act], i) => ok ? `<div class="li st-done"><span class="st-dot">${ic('check', 'sm')}</span><div class="grow t">${t}</div></div>`
      : `<${act.startsWith('href') ? 'a' : 'button'} class="li ${i === next ? 'st-next' : ''}" ${act}><span class="st-dot">${ic(icon, 'sm')}</span><div class="grow t">${t}</div>${ic('chevron-right', 'chev')}</${act.startsWith('href') ? 'a' : 'button'}>`).join('')}</div></section>`;
}
const ring = (pct, done) => { const r = 27, c = 2 * Math.PI * r; return `<div class="ring ${done ? 'done' : ''}" role="img" aria-label="${Math.floor(Math.min(1, pct) * 100)}% saved"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="tr" cx="32" cy="32" r="${r}"/><circle class="fl" cx="32" cy="32" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${c.toFixed(1)}" data-off="${(c * (1 - Math.min(1, pct))).toFixed(1)}"/></svg><span class="pc">${done ? ic('check') : Math.floor(Math.min(1, pct) * 100) + '%'}</span></div>`; };
function missionsHtml(limit) {
  const ai = S.me.gold || S.me.scanEvery, all = S.me.missions.filter(x => ai || !['scan', 'list'].includes(x.id));   // AI missions only when the user has AI
  const list = limit ? [...all].sort((a, b) => a.done - b.done).slice(0, limit) : all;
  return `<div>${list.map(x => `<div class="mission ${x.done ? 'done' : ''}"><span class="tile-ic">${ic(x.done ? 'check' : MIS_IC[x.id] || 'sparkles')}</span><div class="grow"><div class="t">${esc(x.title)}</div><div class="small muted">${esc(x.how)}</div></div><span class="pill ${x.done ? 'green' : ''}">${x.xp ? '+' + x.xp + ' XP' : '1 XP / €1'}</span></div>`).join('')}</div>`;
}
function checkinRow() {
  const c = S.me.checkin, day = Math.min(7, c.done + (c.claimed ? 0 : 1)), xp = c.xp[day - 1] * (S.me.gold ? 2 : 1);
  return `<div class="row between mt8" style="padding-top:12px;border-top:1px solid var(--border)"><div><b>Daily check-in</b><div class="small muted">Day ${day} of 7${c.claimed ? ' · done for today' : ''}</div></div>
    ${c.claimed ? `<span class="pill green">${ic('check')}Checked in</span>` : c.canStart ? `<button class="btn btn-primary sm" data-checkin>Check in · +${xp} XP</button>` : '<span class="small muted">Starts tomorrow</span>'}</div>`;
}
async function checkIn(btn) {
  busy(btn, true);
  try { const r = await api('checkin'); toast(r.ok ? `Day ${r.day} check-in: +${r.xp} XP` : r.reason, r.ok ? 'ok' : 'info'); if (r.day === 7) celebrate(true); rerender(); }
  catch (x) { toast(x.message, 'err'); busy(btn, false); }
}
// buttons that appear on several screens
function wireCommon() {
  $$('[data-newsub]', app).forEach(b => b.onclick = () => {
    const cap = S.cfg.caps?.subsFree ?? 5;
    if (!S.me.gold && liveSubs().length >= cap) { toast(`The free plan tracks up to ${cap} subscriptions. Sofa Gold tracks unlimited.`, 'info'); return planSheet(); }
    subSheet(null);
  });
  $$('[data-sub]', app).forEach(b => b.onclick = () => subSheet(S.me.subs.find(s => s.id === b.dataset.sub)));
  if ($('#hed', app)) $('#hed', app).onclick = e => { const d = $('.eddie', e.currentTarget); whirl(d); };
  $$('[data-dep]', app).forEach(b => b.onclick = () => depositSheet(S.me.goals.find(g => g.id === b.dataset.dep), false));
  $$('[data-wd]', app).forEach(b => b.onclick = () => depositSheet(S.me.goals.find(g => g.id === b.dataset.wd), true));
  $$('[data-newgoal]', app).forEach(b => b.onclick = () => goalSheet(null));
  $$('[data-checkin]', app).forEach(b => b.onclick = () => checkIn(b));
  $$('[data-additem]', app).forEach(b => b.onclick = () => editSheet(null));
}
document.addEventListener('click', e => { if (e.target.closest('[data-plan]')) { e.preventDefault(); planSheet(); } });

// ---------- Scan ----------
function scanQuota() {
  const m = S.me;
  if (!aiOn()) return '<span class="pill">AI off</span>';
  if (m.gold) return `<span class="pill gold">${m.scansLeft} of ${m.scanLimit} left ${m.goldTrial ? 'on your free day' : 'this month'}</span>`;
  if (!m.scanEvery) return `<span class="pill gold">${ic('crown')}Sofa Gold</span>`;
  return m.scansLeft ? `<span class="pill green">${ic('check')}Free scan ready</span>` : `<span class="pill">${ic('clock')}Next: ${weekday(m.nextFreeScan || ymdLocal())}</span>`;
}
V.scan = () => {
  const m = S.me, room = S.scanMode === 'room', needGold = aiOn() && !m.gold && !m.scansLeft && !m.scanEvery, can = aiOn() && (m.scansLeft > 0 || needGold);
  app.innerHTML = `${head('Scan', room ? 'Photograph a room. We’ll spot what’s worth selling.' : 'Photograph one thing. We’ll check what it really sells for.')}
  <div class="seg" role="tablist" aria-label="What to scan" style="max-width:420px;margin-bottom:16px">
    <button role="tab" aria-selected="${room}" data-mode="room">${ic('armchair', 'sm')}Whole room</button><button role="tab" aria-selected="${!room}" data-mode="item">${ic('tag', 'sm')}One item</button></div>
  ${!aiOn() ? `<div class="banner info" style="margin-bottom:16px">${ic('info')}<div class="grow"><b>AI scanning isn’t switched on yet</b><div class="small muted">You can still add things by hand${room ? ', or see what a room scan looks like' : ''}.</div></div></div>` : ''}
  <div class="scan-layout">
    <div class="viewfinder"><i class="vf-glow" aria-hidden="true"></i><div class="vf-in"><span class="vf-ic">${ic(room ? 'scan' : 'camera')}</span>
      <h2>${room ? 'Photograph your room' : 'Photograph the item'}</h2>
      <p>${room ? 'Stand in a corner and fit as much of the room in as you can, in good light.' : 'Fill the frame with the item. Get the brand or label in if you can.'}</p>
      <div class="row wrap mt8" style="justify-content:center"><button class="btn btn-gold" id="cam" ${can ? '' : 'disabled'}>${ic('camera')}Take a photo</button><button class="btn btn-glass" id="lib" ${can ? '' : 'disabled'}>${ic('image')}Choose a photo</button></div>
    </div></div>
    <aside class="card stack s16">
      <div class="row between"><h3>How it works</h3>${scanQuota()}</div>
      <ol class="steps">${(room ? [['Photograph your room', 'One photo of the whole room counts as one scan.'], ['AI spots what’s worth selling', 'Up to 8 things, each with a rough second-hand value.'], ['Save them to My Stuff', 'Then check the exact price of anything you want to sell.']]
        : [['Photograph one item', 'A clear photo of just that thing.'], ['AI checks real sold listings', 'It searches the web for what the same item really sold for.'], ['Get a price and a listing', 'With the sources, and a listing ready to post.']]).map(([b, s]) => `<li><div><b>${b}</b><span>${s}</span></div></li>`).join('')}</ol>
      ${needGold ? `<div class="card gold-promo tight"><div class="row"><span class="tile-ic gold">${ic('crown')}</span><div class="grow"><b>AI scans come with Sofa Gold</b><p class="small muted">${m.aiMonth} AI scans and listings a month.${m.trialUsed ? '' : ' Try it free for a day.'}</p></div></div><button class="btn btn-gold block mt12" data-plan>${ic('crown')}${m.trialUsed ? 'See Sofa Gold' : 'Try Gold free for a day'}</button></div>` : ''}
      ${aiOn() && m.gold && !m.scansLeft ? `<p class="note">${ic('clock')}<span>You’ve used this month’s AI scans and listings. More on the 1st.</span></p>` : ''}
      ${aiOn() && !m.gold && m.scanEvery && !m.scansLeft ? `<p class="note">${ic('clock')}<span>Free plan: 1 AI scan every ${m.scanEvery} days. Your next one is ${weekday(m.nextFreeScan || ymdLocal())}. <a href="#" data-plan>Sofa Gold</a> has no limits.</span></p>` : ''}
      ${aiOn() && !m.gold && m.scanEvery && m.scansLeft ? `<p class="note">${ic('info')}<span>Free plan: 1 AI scan every ${m.scanEvery} days, for a room or a single item.</span></p>` : ''}
      <div class="stack s8"><button class="btn btn-secondary" data-additem>${ic('plus')}Add something by hand</button>${room && (!aiOn() || needGold) ? `<button class="btn btn-ghost" id="sample">${ic('sparkles')}See a sample room scan</button>` : ''}</div>
    </aside>
  </div>`;
  $$('[data-mode]', app).forEach(b => b.onclick = () => { S.scanMode = b.dataset.mode; rerender(); });
  $('#cam').onclick = () => (needGold ? planSheet() : room ? roomScan(true) : itemScan(true));
  $('#lib').onclick = () => (needGold ? planSheet() : room ? roomScan(false) : itemScan(false));
  if ($('#sample')) $('#sample').onclick = () => showRoom(SAMPLE, 0, true);
  wireCommon();
};
// a sample result on a demo room, offered while AI scanning is off or the user has no AI scans (clearly labelled, cannot be saved)
const SAMPLE = { id: 'sample', url: 'sample-room.jpg', items: [
  { name: 'Electric guitar', cat: 'Music', low: 220, typical: 320, high: 420, conf: 'medium', x: 0.687, y: 0.555 }, { name: 'Vinyl record collection', cat: 'Books & media', low: 140, typical: 210, high: 300, conf: 'low', x: 0.324, y: 0.765 },
  { name: 'Games console with controller', cat: 'Gaming', low: 130, typical: 180, high: 220, conf: 'medium', x: 0.489, y: 0.659 }, { name: 'Over-ear headphones', cat: 'Electronics', low: 80, typical: 130, high: 170, conf: 'medium', x: 0.573, y: 0.492 },
  { name: 'Camera drone', cat: 'Electronics', low: 170, typical: 240, high: 300, conf: 'low', x: 0.634, y: 0.185 }, { name: 'Film camera', cat: 'Electronics', low: 90, typical: 160, high: 220, conf: 'low', x: 0.576, y: 0.165 }] };

function scanningView(url, room) {
  app.innerHTML = `${head(room ? 'Scanning your room' : 'Checking prices', room ? 'This usually takes 10 to 30 seconds.' : 'Looking up what the same thing really sold for. Up to a minute.')}
  <div class="scan-layout scanning"><div class="photo"><img src="${url}" alt="Your photo"></div>
    <div class="card scan-status"><ul>${(room ? ['Looking around the room', 'Spotting things worth selling', 'Estimating second-hand values', 'Adding it all up'] : ['Recognising the item', 'Searching real sold listings', 'Working out a fair price']).map((t, i) => `<li data-s="${i}"><span class="dot"></span>${t}</li>`).join('')}</ul>
      <p class="note mt8">${ic('lock')}<span>Your photo is only used for this scan. We don’t keep it.</span></p></div></div>`;
  FX.play('whoosh');
  const gap = reduced() ? 300 : 1300, lis = $$('.scan-status li', app), n = lis.length;
  let i = 0, ready = false, waiting = false, finish;
  const next = () => { i++; tick(); };
  const tick = () => {
    if (!lis[0].isConnected) return;
    lis.forEach((li, j) => { li.className = j < i ? 'done' : j === i ? 'on' : ''; if (j < i && !$('.dot .ic', li)) $('.dot', li).innerHTML = ic('check', 'sm'); });
    if (i) { FX.play('tick'); FX.buzz(5); }
    if (i === n) return finish();
    if (i < n - 1) S.scanTick = setTimeout(next, gap);
    else if (ready) S.scanTick = setTimeout(next, 450);
    else waiting = true;
  };
  tick();
  // called when the server answers: the last step ticks off, then the result shows
  return () => new Promise(ok => { finish = ok; ready = true; if (waiting) S.scanTick = setTimeout(next, 450); });
}
function scanFail(msg, status) {
  clearTimeout(S.scanTick);
  app.innerHTML = `${back('#scan', 'Scan')}<div class="card empty"><span class="tile-ic">${ic('triangle-alert')}</span><h2>That didn’t work</h2><p>${esc(msg)}</p>
    <div class="row"><a class="btn btn-primary" href="#scan">Back to Scan</a>${status === 503 || status === 429 ? `<button class="btn btn-secondary" data-additem>${ic('plus')}Add it by hand</button>` : ''}</div></div>`;
  wireCommon();
}
async function roomScan(capture) {
  const f = capture ? await camera(true) : await pickImage(false); if (!f) return;
  let img; try { img = await shrink(f, 1600); } catch (x) { return toast(x.message, 'err'); }
  const done = scanningView(img.url, true);
  try { const r = await api('room-scan', { image: img.data, mediaType: img.type }); await done(); showRoom({ ...r.room, url: img.url }, r.xp); }
  catch (x) { scanFail(x.message, x.status); }
}
function showRoom(r, xp, sample) {
  const items = r.items, pick = new Set(items.map((_, i) => i)), total = () => [...pick].reduce((t, i) => t + items[i].typical, 0);
  if (!items.length) {
    app.innerHTML = `${back('#scan', 'Scan')}${head('Nothing to sell spotted', 'We couldn’t see anything worth selling in that photo.')}<div class="scan-layout"><div class="photo"><img src="${r.url}" alt="Your photo"></div>
      <div class="card stack"><p>Try a wider photo of the room in good light, or scan one thing at a time.</p><a class="btn btn-primary" href="#scan">Try again</a><button class="btn btn-secondary" data-additem>${ic('plus')}Add something by hand</button></div></div>`;
    return wireCommon();
  }
  const at = i => (reduced() ? 0 : 900 + i * 380);   // pins and rows appear one by one after the sweep
  const label = () => `${ic('package')}Save ${pick.size} thing${pick.size === 1 ? '' : 's'} to My Stuff`;
  app.innerHTML = `${back('#scan', 'Scan')}${head(`We found ${items.length} thing${items.length === 1 ? '' : 's'}`, sample ? 'A sample scan of a demo room, so you can see how it works.' : 'Tap a number to see what it is. Untick anything you want to keep.', xp ? `<span class="pill gold">${ic('sparkles')}+${xp} XP</span>` : sample ? '<span class="pill gold">Sample</span>' : '')}
  <div class="scan-layout">
    <div class="photo reveal"><img src="${r.url}" alt="${sample ? 'Demo room' : 'Your room'}"><div class="pins">${items.map((it, i) => `<button class="pin" style="left:${it.x * 100}%;top:${it.y * 100}%;animation-delay:${at(i)}ms" data-pin="${i}" aria-label="${i + 1}: ${esc(it.name)}, about ${eur(it.typical)}">${i + 1}</button>`).join('')}</div></div>
    <div class="stack s16">
      <div class="card"><div class="card-h"><div><p class="muted small">Could sell for about</p><div class="big-num tnum money" id="rt">${eur(0)}</div></div><span class="pill brand">${ic('scan')}${items.length} found</span></div>
        <div class="list found-list">${items.map((it, i) => `<div class="li on-pick row-in" style="animation-delay:${at(i)}ms" data-row="${i}" role="checkbox" aria-checked="true" tabindex="0"><span class="boxcheck">${ic('check')}</span><span class="num">${i + 1}</span>
          <div class="grow" style="min-width:0"><div class="t">${esc(it.name)}</div><div class="s">${esc(it.cat)} · ${confWord(it.conf)}</div></div><div class="v">${eur(it.typical)}<small>${eur(it.low)}–${eur(it.high)}</small></div></div>`).join('')}</div></div>
      <p class="note">${ic('info')}<span>Rough guesses from the photo, not checked against real sales yet. In My Stuff, tap <b>Get exact price</b> on anything to check real sold listings.</span></p>
    </div>
  </div>
  <div class="sticky-cta">${sample ? `<a class="btn btn-primary block" href="#scan">${ic('chevron-left')}Back to Scan</a>` : `<button class="btn btn-primary block" id="save">${label()}</button>`}</div>`;
  // the signature moment: gold sweep, pins pop one at a time, the total counts up, then a soft cash sound
  S.shown.rt = 0; countUp($('#rt'), total(), 'rt', eur, at(items.length - 1) + 300);
  items.forEach((_, i) => setTimeout(() => { if ($('.pins', app)) { FX.play('pop', i); FX.buzz(6); } }, at(i)));
  setTimeout(() => { if ($('#rt')?.isConnected) { $('#rt').classList.add('glow'); FX.play('cash'); FX.buzz([10, 40, 18]); } }, at(items.length - 1) + 360);
  let lbl;
  const showLabel = i => {
    lbl?.remove(); $$('.pin', app).forEach(p => p.classList.toggle('hl', +p.dataset.pin === i)); $$('[data-row]', app).forEach(x => x.classList.toggle('hl', +x.dataset.row === i));
    if (i == null) return;
    const it = items[i]; lbl = document.createElement('div'); lbl.className = 'pin-label';
    lbl.style.left = Math.min(85, Math.max(15, it.x * 100)) + '%'; lbl.style.top = it.y * 100 + '%';
    lbl.innerHTML = `${esc(it.name)} · <b>${eur(it.typical)}</b>`; $('.pins', app).appendChild(lbl);
  };
  const toggle = i => {
    pick.has(i) ? pick.delete(i) : pick.add(i);
    const row = $(`[data-row="${i}"]`, app), on = pick.has(i);
    row.classList.toggle('on-pick', on); row.classList.toggle('off', !on); row.setAttribute('aria-checked', on);
    $(`[data-pin="${i}"]`, app).classList.toggle('off', !on); countUp($('#rt'), total(), 'rt', eur, 350);
    if ($('#save')) { $('#save').innerHTML = label(); $('#save').disabled = !pick.size; }
  };
  $$('.pin', app).forEach(p => p.onclick = () => showLabel(+p.dataset.pin));
  $$('[data-row]', app).forEach(row => {
    const i = +row.dataset.row;
    row.onclick = () => toggle(i);
    row.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(i); } };
    row.onmouseenter = () => showLabel(i);
  });
  $('.found-list', app).onmouseleave = () => showLabel(null);
  if ($('#save')) $('#save').onclick = async e => {
    const btn = e.currentTarget; busy(btn, true);
    try {
      const d = await api('item-add', { roomId: r.id, picks: [...pick] });
      await Promise.all([...pick].map(async i => { const id = 'r' + r.id + i; if (d.added.includes(id)) thumbs.set(id, await crop(r.url, items[i].x, items[i].y)); }));
      celebrate(); toast(`Saved ${d.added.length} thing${d.added.length === 1 ? '' : 's'} to My Stuff`); S.stuff = { q: '', cat: 'All', status: 'all' }; go('stuff');
    } catch (x) { toast(x.message, 'err'); busy(btn, false); }
  };
}
async function itemScan(capture, itemId) {
  const f = capture ? await camera(false) : await pickImage(false); if (!f) return;
  let img; try { img = await shrink(f, 1280); } catch (x) { return toast(x.message, 'err'); }
  const done = scanningView(img.url, false);
  try {
    const r = await api('scan', { image: img.data, mediaType: img.type, note: S.note || '', itemId });
    await done(); S.note = '';
    if (r.itemId && !thumbs.get(r.itemId)) thumbs.set(r.itemId, await crop(img.url, 0.5, 0.5, 0.9));
    itemResult(r.result, img.url, r.xp, r.itemId, itemId);
  } catch (x) { scanFail(x.message, x.status); }
}
function itemResult(r, url, xp, doneId, askedId) {
  if (r.status !== 'ok') {
    app.innerHTML = `${back('#scan', 'Scan')}<div class="scan-layout"><div class="photo"><img src="${url}" alt="Your photo"></div><div class="card stack">
      <span class="pill warn" style="align-self:flex-start">${ic('info')}Not sure yet</span><h2>We won’t guess a price.</h2><p>${esc(r.question)}</p>
      <div><label for="note">Add a detail (brand, model, size)</label><input class="field" id="note" maxlength="200" placeholder="e.g. Sony, PS4 Slim, 500 GB"></div>
      ${S.me.scansLeft ? `<button class="btn btn-primary" id="again">${ic('camera')}Take another photo</button><p class="small muted">This one counted as a scan. Your next try uses your next scan.</p>`
        : `<p class="note">${ic('clock')}<span>That used your scan. Your next free scan is ${weekday(S.me.nextFreeScan || ymdLocal())}.</span></p><button class="btn btn-secondary" data-additem>${ic('plus')}Add it by hand</button>`}</div></div>`;
    if (!S.me.scansLeft) return wireCommon();
    $('#again').onclick = () => { S.note = $('#note').value; itemScan(true, askedId); };
    return;
  }
  const name = [r.item.maker, r.item.model].filter(Boolean).join(' ') || r.item.type || 'Item';
  const conf = { high: ['green', 'High confidence'], medium: ['gold', 'Medium confidence'], low: ['warn', 'Low confidence'] }[r.confidence];
  app.innerHTML = `${back(doneId ? '#stuff' : '#scan', doneId ? 'My Stuff' : 'Scan')}
  <div class="scan-layout"><div class="photo"><img src="${url}" alt="Your photo"></div>
  <div class="stack s16"><section class="card">
    <div class="row between wrap"><span class="pill ${conf[0]}">${ic('badge-check')}${conf[1]}</span>${xp ? `<span class="pill gold">${ic('sparkles')}+${xp} XP</span>` : ''}</div>
    <h2 class="mt12">${esc(name)}</h2><p class="muted small mt4">${esc([r.item.type, r.item.era].filter(Boolean).join(' · '))}</p>
    <p class="muted small mt16">Could sell for</p><div class="price-big" data-count="scanp" data-to="${r.price.typical}">${eur(r.price.typical)}</div>
    <div class="range3 mt12"><div><b>${eur(r.price.low)}</b><small>Low</small></div><div class="mid"><b>${eur(r.price.typical)}</b><small>Typical</small></div><div><b>${eur(r.price.high)}</b><small>High</small></div></div>
    ${r.item.condition ? `<p class="mt12 small"><b>Condition:</b> ${esc(r.item.condition)}</p>` : ''}<p class="muted small mt8">${esc(r.why)}</p>
    <h4 class="mt16">Where the prices came from</h4><ul class="src-list mt8">${r.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${ic('external-link', 'sm')}<span class="ellipsis">${esc(s.title)}</span></a></li>`).join('')}</ul>
    <p class="small muted mt12">A guide from real listings, not a promise. You set the final price.</p></section>
    ${doneId ? `<div class="banner info">${ic('circle-check')}<div class="grow small">Updated in My Stuff with the checked price.</div></div><a class="btn btn-primary" href="#stuff">Back to My Stuff</a>`
      : `<button class="btn btn-primary" id="keep">${ic('package')}Save to My Stuff</button>`}
    <div class="row"><button class="btn btn-secondary grow" id="lst">${ic('sparkles')}Sell it with AI</button><button class="btn btn-ghost grow" id="sold">${ic('tag')}I sold it</button></div>
  </div></div>`;
  if ($('#keep')) $('#keep').onclick = async e => {
    busy(e.currentTarget, true);
    try { const d = await api('item-add', { scanId: r.id }); if (d.added[0]) thumbs.set(d.added[0], await crop(url, 0.5, 0.5, 0.9)); toast('Saved to My Stuff'); go('stuff'); }
    catch (x) { toast(x.message, 'err'); busy(e.currentTarget, false); }
  };
  $('#lst').onclick = async e => {
    let it = S.me.items.find(x => x.scanId === r.id);
    if (!it) { busy(e.currentTarget, true); try { const d = await api('item-add', { scanId: r.id }); if (d.added[0]) thumbs.set(d.added[0], await crop(url, 0.5, 0.5, 0.9)); it = S.me.items.find(x => x.id === d.added[0]); } catch (x) { toast(x.message, 'err'); } busy(e.currentTarget, false); }
    if (it) sellFlow(it);
  };
  $('#sold').onclick = () => saleSheet({ item: name, price: r.price.typical });
  after(); setTimeout(() => { if ($('.price-big', app)) { $('.price-big', app).classList.add('glow'); FX.play('cash'); FX.buzz([10, 40, 18]); } }, 950);
}

// ---------- My Stuff ----------
V.stuff = () => {
  const m = S.me, s = m.money.stuff, cats = ['All', ...new Set(m.items.map(i => i.cat))];
  const showCats = m.items.length >= 8;   // fewer choices until there's enough to filter
  if (!showCats || !cats.includes(S.stuff.cat)) S.stuff.cat = 'All';
  app.innerHTML = `${head('My Stuff', m.items.length ? `${s.count} thing${s.count === 1 ? '' : 's'} you could sell` : 'Everything you could sell, in one place.', `<button class="btn btn-primary sm" data-additem>${ic('plus')}Add</button>`)}
  ${m.items.length ? `${glow(`Your stuff is worth · ${CUR()}`, bigNum('stuff', s.typical), s.count ? (s.low === s.high ? `${s.count} thing${s.count === 1 ? '' : 's'} to sell` : `Somewhere between ${eur(s.low)} and ${eur(s.high)}`) : 'Nothing unsold',
      [['tag', `${s.selling} selling`], ['banknote', `${eurc(s.sold)} sold`]])}
    <div class="toolbar"><div class="input-ic">${ic('search')}<input class="field" id="q" type="search" placeholder="Search your stuff" value="${esc(S.stuff.q)}" aria-label="Search your stuff"></div>
      <div class="seg" role="tablist" aria-label="Status">${[['all', 'All'], ['keep', 'Keeping'], ['selling', 'Selling'], ['sold', 'Sold']].map(([v, t]) => `<button role="tab" aria-selected="${S.stuff.status === v}" data-st="${v}">${t}</button>`).join('')}</div></div>
    ${showCats ? `<div class="chips" style="margin-bottom:20px" aria-label="Category">${cats.map(c => `<button class="chip ${S.stuff.cat === c ? 'on' : ''}" data-cat="${esc(c)}" aria-pressed="${S.stuff.cat === c}">${c === 'All' ? '' : ic(CAT_IC[c] || 'package')}${esc(c)}</button>`).join('')}</div>` : ''}
    <div class="items" id="list"></div>`
  : `<section class="card empty"><span class="tile-ic brand">${ic('package')}</span><h2>Nothing here yet</h2><p>Scan a room and save what’s worth selling, or add things by hand.</p>
      <div class="row"><a class="btn btn-primary" href="#scan">${ic('scan')}Scan a room</a><button class="btn btn-secondary" data-additem>${ic('plus')}Add by hand</button></div></section>`}`;
  if (m.items.length) {
    drawStuff();
    $('#q').oninput = e => { S.stuff.q = e.target.value; drawStuff(); };
    $$('[data-st]', app).forEach(b => b.onclick = () => { S.stuff.status = b.dataset.st; $$('[data-st]', app).forEach(x => x.setAttribute('aria-selected', x === b)); drawStuff(); });
    $$('[data-cat]', app).forEach(b => b.onclick = () => { S.stuff.cat = b.dataset.cat; $$('[data-cat]', app).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); drawStuff(); });
  }
  wireCommon();
};
function drawStuff() {
  const { q, cat, status } = S.stuff, ql = q.trim().toLowerCase();
  const list = S.me.items.filter(i => (cat === 'All' || i.cat === cat) && (status === 'all' || i.status === status) && (!ql || `${i.name} ${i.cat} ${i.note}`.toLowerCase().includes(ql)));
  $('#list').innerHTML = list.length ? list.map(it => `<button class="item-card" data-item="${it.id}">${thumbHtml(it)}<div class="grow" style="min-width:0"><div class="t">${esc(it.name)}</div>
      <div class="s">${it.status === 'sold' ? 'Sold' : rangeText(it)} · ${esc(it.cat)}</div><div class="row gap8 mt4">${statusPill(it.status)}${confHtml(it.conf)}</div></div>
      <div class="v ${it.status === 'sold' ? 'pos' : ''}">${it.status === 'sold' ? eurc(it.soldFor) : eur(it.typical)}</div></button>`).join('')
    : `<div class="card empty" style="grid-column:1/-1"><p>Nothing matches. Try another search or filter.</p></div>`;
  $$('[data-item]', app).forEach(b => b.onclick = () => itemSheet(b.dataset.item));
}
function itemSheet(id) {
  const it = S.me.items.find(x => x.id === id); if (!it) return;
  const sold = it.status === 'sold';
  const el = sheet(`${sheetHead(esc(it.name), esc(it.cat))}
    <div class="item-hero">${thumbHtml(it)}<div class="grow"><p class="muted small">${sold ? 'Sold for' : 'Worth about'}</p><div class="price-big" style="font-size:38px">${eurc(sold ? it.soldFor : it.typical)}</div>
      <p class="small muted mt4">${sold ? `Estimate was ${rangeText(it)}` : `Range ${rangeText(it)}`}</p></div></div>
    <div class="row gap8 mt12 wrap"><span class="pill ${it.scanId ? 'green' : it.src === 'room' ? 'gold' : ''}">${ic(it.scanId ? 'badge-check' : it.src === 'room' ? 'scan' : 'pencil')}${srcText(it)}</span>${confHtml(it.conf)}</div>
    ${it.note ? `<p class="mt12 small">${esc(it.note)}</p>` : ''}
    <div class="label mt16">Status</div>
    <div class="seg" role="tablist" aria-label="Status">${[['keep', 'Keeping'], ['selling', 'Selling'], ['sold', 'Sold']].map(([v, t]) => `<button role="tab" aria-selected="${it.status === v}" data-status="${v}">${t}</button>`).join('')}</div>
    ${sold ? '' : `<button class="btn btn-primary block mt16" data-a="sell">${ic('sparkles')}${it.sellVia?.length ? 'Sell it somewhere else' : 'Sell it with AI'}</button>`}
    ${it.ebay ? `<a class="btn btn-ghost block mt8" href="${esc(it.ebay.url)}" target="_blank" rel="noopener">${ic('external-link')}See it on eBay</a>` : ''}
    <div class="actions mt16">
      <button class="act" data-a="exact">${ic('scan')}${it.scanId ? 'Re-check price' : 'Get exact price'}</button>
      <button class="act" data-a="edit">${ic('pencil')}Edit</button>
      <button class="act" data-a="photo">${ic('camera')}${thumbs.get(it.id) ? 'New photo' : 'Add photo'}</button>
      <button class="act" data-a="proof">${ic('receipt')}Sold? Get XP</button>
      <button class="act danger" data-a="remove">${ic('trash-2')}Remove</button>
    </div>`);
  const done = () => { el.close(true); rerender(); };
  $$('[data-status]', el).forEach(b => b.onclick = async () => {
    const st = b.dataset.status; if (st === it.status) return;
    if (st === 'sold') { el.close(true); return soldSheet(it); }
    try { await api('item-update', { id: it.id, item: { status: st } }); toast(st === 'selling' ? 'Marked as for sale' : 'Marked as keeping'); done(); } catch (x) { toast(x.message, 'err'); }
  });
  const A = {
    sell: () => { el.close(true); sellFlow(it); },
    exact: () => {
      if (!aiOn()) return toast('AI scanning isn’t switched on yet.', 'info');
      if (!S.me.scansLeft) return S.me.gold ? toast('You’ve used this month’s AI scans and listings. More on the 1st.', 'info') : S.me.scanEvery ? toast(`Your next free scan is ${weekday(S.me.nextFreeScan || ymdLocal())}.`, 'info') : planSheet();
      el.close(true);
      const p = sheet(`${sheetHead('Get the exact price', `Take a clear photo of the ${esc(it.name.toLowerCase())}. We’ll check real sold listings. Uses 1 scan.`)}
        <div class="stack s8"><button class="btn btn-primary" data-c="1">${ic('camera')}Take a photo</button><button class="btn btn-secondary" data-c="0">${ic('image')}Choose a photo</button></div>`);
      $$('[data-c]', p).forEach(b => b.onclick = () => { p.close(true); S.scanMode = 'item'; itemScan(b.dataset.c === '1', it.id); });
    },
    edit: () => { el.close(true); editSheet(it); },
    photo: async () => {
      const f = await pickImage(false); if (!f) return;
      try { const img = await shrink(f, 900); thumbs.set(it.id, await crop(img.url, 0.5, 0.5, 0.9)); toast('Photo saved on this device'); done(); } catch (x) { toast(x.message, 'err'); }
    },
    proof: () => { el.close(true); saleSheet({ item: it.name, price: it.soldFor || it.typical }); },
    remove: async () => {
      if (!await confirmBox(`Remove ${it.name}?`, 'It comes off your list and your totals. You can add it again later.', 'Remove', true)) return;
      try { await api('item-remove', { id: it.id }); thumbs.del(it.id); toast('Removed'); done(); } catch (x) { toast(x.message, 'err'); }
    },
  };
  $$('[data-a]', el).forEach(b => b.onclick = () => A[b.dataset.a](b));
}
function soldSheet(it) {
  const el = sheet(`${sheetHead('Nice one. What did it sell for?', esc(it.name))}
    <form class="stack" id="sf"><div><label for="sp">Sold for</label><div class="prefix"><input class="field" id="sp" type="number" min="0" step="0.01" inputmode="decimal" value="${it.ask ?? it.typical}" required></div></div>
    <p class="err" id="serr"></p><div class="sh-foot"><button type="button" class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary">Mark as sold</button></div></form>`);
  $('#sf', el).onsubmit = async e => {
    e.preventDefault(); const b = e.submitter, price = +$('#sp', el).value; busy(b, true);
    try {
      await api('item-update', { id: it.id, item: { status: 'sold', soldFor: price } });
      el.close(true); rerender(); soldMoment(it.name, price);
    } catch (x) { $('#serr', el).textContent = x.message; busy(b, false); }
  };
}
const setRing = (r, pct) => { const c = $('.fl', r), len = 2 * Math.PI * 27, p = Math.min(1, pct); c.style.strokeDashoffset = (len * (1 - p)).toFixed(1); $('.pc', r).textContent = Math.floor(p * 100) + '%'; };
// after a sale: the money counts up, then shows how much closer the current goal could get
function soldMoment(name, price) {
  const g = S.me.goals.find(x => !x.done), put = g ? Math.round(Math.min(price, g.target - g.saved) * 100) / 100 : 0, then = g ? (g.saved + put) / g.target : 0;
  const el = sheet(`<div class="moment"><span class="moment-ic">${ic('banknote')}</span><p class="muted">You sold ${esc(name)}</p><div class="moment-num money" id="mn">${eurc(0)}</div>
    ${g && put > 0 ? `<div class="moment-goal"><div class="row">${ring(g.saved / g.target, false)}<div class="grow"><b>${esc(g.name)}</b><p class="small muted mt4" id="mg">Put it towards this goal and you’re <b>${Math.floor(then * 100)}%</b> there.</p></div></div>
      <button class="btn btn-primary block mt16" data-put>${ic('piggy-bank')}Add ${eurc(put)} to ${esc(g.name)}</button></div>` : ''}
    <div class="stack s8 mt12"><button class="btn btn-secondary block" data-proof>${ic('receipt')}Send proof for XP</button><button class="btn btn-ghost block" data-close>Done</button></div></div>`);
  if ($('.ring', el)) requestAnimationFrame(() => setRing($('.ring', el), g.saved / g.target));
  S.shown.mn = 0; countUp($('#mn', el), price, 'mn', eurc, 1100);
  setTimeout(() => { if (el.isConnected) { $('#mn', el).classList.add('glow'); celebrate(false, 'cash'); } }, 1150);
  $('[data-proof]', el).onclick = () => { el.close(true); saleSheet({ item: name, price }); };
  if ($('[data-put]', el)) $('[data-put]', el).onclick = async e => {
    const b = e.currentTarget; busy(b, true);
    try {
      const d = await api('goal-add', { id: g.id, amount: put });
      setRing($('.ring', el), then); FX.play('success'); FX.buzz(14);
      b.innerHTML = `${ic('check')}Added. Done`; b.disabled = false; b.onclick = () => el.close(); $('.moment .btn-ghost[data-close]', el).hidden = true;
      $('#mg', el).innerHTML = d.reached ? '<b>Goal reached!</b> Nice work.' : `You’re <b>${Math.floor(then * 100)}%</b> of the way there.`;
      if (d.reached) celebrate(true); rerender();
    } catch (x) { toast(x.message, 'err'); busy(b, false); }
  };
}
function editSheet(it) {
  const isNew = !it, x = it || { name: '', cat: 'Other', low: '', typical: '', high: '', note: '' }, cats = S.cfg.cats?.items || Object.keys(CAT_IC);
  const el = sheet(`${sheetHead(isNew ? 'Add something' : 'Edit item', isNew ? 'Anything you might sell. You can change it later.' : '')}
  <form class="stack" id="ef">
    <div><label for="en">Name</label><input class="field" id="en" maxlength="80" value="${esc(x.name)}" placeholder="e.g. Road bike" required></div>
    <div><label for="ec">Category</label><select class="field" id="ec">${cats.map(c => `<option ${c === x.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    <div><label for="et">Worth about</label><div class="prefix"><input class="field" id="et" type="number" min="0" max="100000" step="1" inputmode="numeric" value="${x.typical}" required></div></div>
    <div class="form-row"><div><label for="elo">Lowest</label><div class="prefix"><input class="field" id="elo" type="number" min="0" step="1" inputmode="numeric" value="${x.low}" placeholder="Optional"></div></div>
      <div><label for="ehi">Highest</label><div class="prefix"><input class="field" id="ehi" type="number" min="0" step="1" inputmode="numeric" value="${x.high}" placeholder="Optional"></div></div></div>
    <div><label for="eno">Notes (condition, size, what’s included)</label><textarea class="field" id="eno" maxlength="300">${esc(x.note)}</textarea></div>
    ${isNew ? '<div><label for="eph">Photo (optional, stays on this device)</label><input class="field" id="eph" type="file" accept="image/*"></div>' : ''}
    <p class="err" id="eerr"></p>
    <div class="sh-foot"><button type="button" class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary">${isNew ? 'Add to My Stuff' : 'Save'}</button></div>
  </form>`);
  $('#ef', el).onsubmit = async e => {
    e.preventDefault(); const b = e.submitter; busy(b, true); $('#eerr', el).textContent = '';
    const v = k => $(k, el).value, t = +v('#et');
    const item = { name: v('#en'), cat: v('#ec'), typical: t, low: v('#elo') === '' ? t : +v('#elo'), high: v('#ehi') === '' ? t : +v('#ehi'), note: v('#eno') };
    if (item.low > t || item.high < t) { $('#eerr', el).textContent = 'Lowest should be at or below “Worth about”, and highest at or above it.'; return busy(b, false); }
    try {
      if (isNew) {
        const f = $('#eph', el).files[0], d = await api('item-add', { item });
        if (f && d.added[0]) { const img = await shrink(f, 900); thumbs.set(d.added[0], await crop(img.url, 0.5, 0.5, 0.9)); }
        toast('Added to My Stuff'); el.close(true); if (S.view === 'stuff') rerender(); else go('stuff');
      } else { await api('item-update', { id: it.id, item }); toast('Saved'); el.close(true); rerender(); }
    } catch (x) { $('#eerr', el).textContent = x.message; busy(b, false); }
  };
}
// ---------- Sell it: AI photo coach -> AI listing -> price -> eBay (automatic) or Vinted / Facebook (prepared, 1 tap) ----------
const PRICE_OPTS = [['quick', 'Quick sale', 'Sells within days'], ['fair', 'Fair price', 'What it usually goes for'], ['top', 'Top price', 'If you can wait']];
const CONDS = ['new', 'like new', 'good', 'fair', 'for parts'];
const asFile = (p, name, i) => fetch(p.url).then(r => r.blob()).then(b => new File([b], `${name}-${i + 1}.jpg`, { type: 'image/jpeg' }));
async function sellFlow(it) {
  if (!aiOn()) return toast('AI selling isn’t switched on yet.', 'info');
  const st = { photos: [], listing: null, price: null, pick: 'fair', where: new Set(), done: {} };
  const el = sheet(`${sheetHead('Sell it', esc(it.name))}<div id="sw"><div class="center pad24"><span class="spin lg"></span><p class="muted mt12">Planning your photos…</p></div></div>`, { wide: true, onClose: rerender });
  const box = $('#sw', el), sub = $('.sh-head p', el), step = (n, t) => { sub.textContent = `Step ${n} of 4 · ${t}`; box.scrollIntoView?.({ block: 'start' }); };
  try { const d = await api('sell-start', { id: it.id }); st.shots = d.sell.shots; st.listing = d.sell.listing || null; st.writes = d.sell.writes; }
  catch (x) { el.close(true); if (x.status === 429 && !S.me.gold) toast(x.message, 'info'); return x.status === 429 && !S.me.gold ? planSheet() : toast(x.message, 'err'); }
  const slug = it.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'photo';

  const photos = () => {
    step(1, 'Photos');
    const extra = st.photos.slice(st.shots.length).filter(Boolean);
    box.innerHTML = `<p class="muted">Take these photos in order. The first one is your main photo.</p>
      <ol class="shots mt12">${st.shots.map((s, i) => `<li><button class="shot-ph" data-shot="${i}" aria-label="${st.photos[i] ? 'Retake' : 'Take'}: ${esc(s.title)}">${st.photos[i] ? `<img src="${st.photos[i].url}" alt="">` : ic('camera')}</button>
        <div class="grow"><b>${i + 1}. ${esc(s.title)}</b><span>${esc(s.tip)}</span></div>${st.photos[i] ? `<span class="pill green sm">${ic('check', 'sm')}</span>` : ''}</li>`).join('')}</ol>
      ${extra.length ? `<div class="row wrap gap8 mt12">${extra.map(p => `<span class="tile-ic"><img src="${p.url}" alt=""></span>`).join('')}</div>` : ''}
      <button class="btn btn-ghost sm mt8" data-more ${st.photos.filter(Boolean).length >= 8 ? 'disabled' : ''}>${ic('image', 'sm')}Add another photo</button>
      <div class="sh-foot"><button class="btn btn-primary" data-next ${st.photos.some(Boolean) ? '' : 'disabled'}>${st.listing ? 'Next' : `${ic('sparkles')}Write my listing`}</button></div>`;
    const add = async (f, i) => { if (!f) return; try { const p = await shrink(f, 1280); if (i == null) st.photos.push(p); else st.photos[i] = p; if (!thumbs.get(it.id)) thumbs.set(it.id, await crop(p.url, 0.5, 0.5, 0.9)); photos(); } catch (x) { toast(x.message, 'err'); } };
    $$('[data-shot]', box).forEach(b => b.onclick = async () => add(await camera(false), +b.dataset.shot));
    $('[data-more]', box).onclick = async () => add(await pickImage(false));
    $('[data-next]', box).onclick = () => st.listing ? review() : write();
  };

  const write = async () => {
    step(2, 'Listing');
    box.innerHTML = `<div class="center pad24"><span class="spin lg"></span><p class="muted mt12">Looking at your photos and writing the listing…</p></div>`;
    try { const d = await api('sell-write', { id: it.id, photos: st.photos.filter(Boolean).slice(0, 4).map(p => p.data) }); st.listing = d.listing; st.writes = (st.writes || 0) + 1; st.price = null; FX.play('pop'); review(); }
    catch (x) { toast(x.message, 'err'); st.listing ? review() : photos(); }
  };

  const review = () => {
    step(2, 'Listing'); const l = st.listing, left = 3 - (st.writes || 0);
    box.innerHTML = `<p class="muted">Written from your photos. Change anything you like.</p>
      <div class="stack mt12"><div><label for="lt">Title</label><input class="field" id="lt" maxlength="80" value="${esc(l.title)}"></div>
      <div><label for="ld">Description</label><textarea class="field" id="ld" rows="6" maxlength="4000">${esc(l.description)}</textarea></div>
      <div><label for="lc">Condition</label><select class="field" id="lc">${CONDS.map(c => `<option ${c === l.condition ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      ${Object.keys(l.details || {}).length ? `<div><div class="label">Item details</div><div class="row wrap gap8">${Object.entries(l.details).map(([k, v]) => `<span class="pill">${esc(k)}: ${esc(v)}</span>`).join('')}</div></div>` : ''}
      <button class="btn btn-ghost sm" data-again ${left > 0 && st.photos.some(Boolean) ? '' : 'disabled'}>${ic('refresh-cw', 'sm')}Write it again · ${Math.max(0, left)} left</button></div>
      <div class="sh-foot"><button class="btn btn-secondary" data-back>Photos</button><button class="btn btn-primary" data-next>Next</button></div>`;
    const keep = () => Object.assign(l, { title: $('#lt', box).value.trim(), description: $('#ld', box).value.trim(), condition: $('#lc', box).value });
    $('[data-again]', box).onclick = write;
    $('[data-back]', box).onclick = () => { keep(); photos(); };
    $('[data-next]', box).onclick = () => { keep(); if (l.title.length < 5 || l.description.length < 10) return toast('Add a title and a short description.', 'err'); price(); };
  };

  const price = () => {
    step(3, 'Price'); const p = st.listing.prices;
    box.innerHTML = `<p class="muted">Pick a price. You can change it later on the site.</p>
      <div class="stack s8 mt12">${PRICE_OPTS.map(([k, t, d]) => `<button class="choice ${st.pick === k ? 'on' : ''}" data-p="${k}" aria-pressed="${st.pick === k}"><span class="tile-ic brand">${ic(k === 'quick' ? 'zap' : k === 'fair' ? 'tag' : 'crown')}</span><span class="grow"><b>${t}</b><span>${d}</span></span><b class="money">${eur(p[k])}</b></button>`).join('')}
      <button class="choice ${st.pick === 'own' ? 'on' : ''}" data-p="own" aria-pressed="${st.pick === 'own'}"><span class="tile-ic brand">${ic('pencil')}</span><span class="grow"><b>My own price</b><span>Type it in</span></span></button>
      <div class="prefix" ${st.pick === 'own' ? '' : 'hidden'}><input class="field" id="op" type="number" min="1" max="100000" step="1" inputmode="numeric" value="${st.price ?? p.fair}" aria-label="Your price in euro"></div></div>
      <div class="sh-foot"><button class="btn btn-secondary" data-back>Back</button><button class="btn btn-primary" data-next>Next</button></div>`;
    $$('[data-p]', box).forEach(b => b.onclick = () => { st.pick = b.dataset.p; FX.play('tick'); price(); if (st.pick === 'own') $('#op', box).focus(); });
    $('[data-back]', box).onclick = review;
    $('[data-next]', box).onclick = () => {
      const v = st.pick === 'own' ? Math.round(+$('#op', box).value) : p[st.pick];
      if (!(v >= 1 && v <= 100000)) return toast(`Enter a price from ${eur(1)}.`, 'err');
      st.price = v; where();
    };
  };

  const where = () => {
    step(4, 'Where'); const e = S.me.ebay || {}, cc = country()[0], ie = cc === 'IE', vinted = VINTED_SITE[cc];
    SELL_AT.ebaycopy[1] = `https://www.${EBAY_SITE[cc] || 'ebay.com'}/sl/sell`; if (vinted) SELL_AT.vinted[1] = `https://www.${vinted}/items/new`;
    const opt = (k, icon, t, d, dis) => `<button class="choice ${st.where.has(k) ? 'on' : ''}" data-w="${k}" aria-pressed="${st.where.has(k)}" ${dis ? 'disabled' : ''}><span class="tile-ic brand">${ic(icon)}</span><span class="grow"><b>${t}</b><span>${d}</span></span>${st.where.has(k) ? ic('check') : ''}</button>`;
    box.innerHTML = `<p class="muted">Pick one or more. Selling for <b>${eur(st.price)}</b>.</p>
      <div class="stack s8 mt12">${ie ? opt('ebay', 'shopping-bag', 'eBay', !e.on ? 'Coming soon' : e.connected ? 'We post it for you' : 'Connect your eBay account once', !e.on) : opt('ebaycopy', 'shopping-bag', 'eBay', 'Ready in 1 tap: we copy it and open eBay')}
      ${ie && e.on && st.where.has('ebay') ? (e.connected ? `<div><label for="pc">Item location (Eircode or postcode)</label><input class="field" id="pc" maxlength="10" autocomplete="postal-code" value="${esc(e.postcode)}" placeholder="e.g. C15 AB12"><p class="small muted mt4">eBay shows buyers the town, not your address. <button class="linkish" data-dis>Disconnect eBay</button></p></div>`
        : `<button class="btn btn-secondary" data-con>${ic('external-link')}Connect eBay</button>`) : ''}
      ${vinted ? opt('vinted', 'shirt', 'Vinted', 'Ready in 1 tap: we copy it and open Vinted') : ''}${opt('facebook', 'users', 'Facebook Marketplace', 'Ready in 1 tap: we copy it and open Facebook')}</div>
      <div class="sh-foot"><button class="btn btn-secondary" data-back>Back</button><button class="btn btn-primary" data-go ${st.where.size && !(st.where.has('ebay') && !e.connected) ? '' : 'disabled'}>${st.where.has('ebay') ? 'Post listing' : 'Next'}</button></div>`;
    $$('[data-w]', box).forEach(b => b.onclick = () => { const k = b.dataset.w; st.where.has(k) ? st.where.delete(k) : st.where.add(k); FX.play('tick'); where(); });
    $('[data-back]', box).onclick = price;
    if ($('[data-con]', box)) $('[data-con]', box).onclick = async ev => {
      busy(ev.currentTarget, true);
      try {
        const w = window.open((await api('ebay-connect')).url, '_blank', 'noopener');
        if (!w) toast('Allow pop-ups, then tap Connect again.', 'info');
        addEventListener('focus', async function back() { removeEventListener('focus', back); try { await api('me'); } catch {} if (box.isConnected) where(); });
      } catch (x) { toast(x.message, 'err'); }
      busy(ev.currentTarget, false);
    };
    if ($('[data-dis]', box)) $('[data-dis]', box).onclick = async () => { try { await api('ebay-disconnect'); st.where.delete('ebay'); where(); } catch (x) { toast(x.message, 'err'); } };
    $('[data-go]', box).onclick = async ev => {
      if (st.where.has('ebay') && !st.done.ebay) {
        const b = ev.currentTarget, l = st.listing; busy(b, true, 'Posting to eBay…');
        try {
          const d = await api('ebay-post', { id: it.id, title: l.title, description: l.description, condition: l.condition, price: st.price, postcode: $('#pc', box).value, photos: st.photos.filter(Boolean).map(p => p.data) });
          st.done.ebay = d.url; if (d.xp) toast(`Listing mission done: +${d.xp} XP`); FX.play('success'); FX.buzz([10, 40, 18]);
        } catch (x) { busy(b, false); return toast(x.message, 'err'); }
      }
      finish();
    };
  };

  const finish = async () => {
    const l = st.listing, text = `${l.title}\n\n${l.description}`, files = await Promise.all(st.photos.filter(Boolean).map((p, i) => asFile(p, slug, i)));
    sub.textContent = 'Nearly there';
    box.innerHTML = `${st.done.ebay ? `<div class="banner info">${ic('circle-check')}<div class="grow"><b>Live on eBay</b><p class="small muted mt4">Listed for ${eur(st.price)}.</p></div><a class="btn btn-secondary sm" href="${esc(st.done.ebay)}" target="_blank" rel="noopener">View</a></div>` : ''}
      ${[...st.where].filter(k => k !== 'ebay').map(k => `<section class="card mt12"><h4>${SELL_AT[k][0]}</h4>
        <ol class="steps mt12"><li><div class="grow"><b>Save your photos</b><button class="btn btn-secondary sm mt8" data-save>${ic('download', 'sm')}Save ${files.length} photo${files.length > 1 ? 's' : ''}</button></div></li>
        <li><div class="grow"><b>Copy and open ${SELL_AT[k][0]}</b><span>Paste the text, add the photos, set ${eur(st.price)}.</span><button class="btn btn-primary sm mt8" data-open="${k}">${ic('copy', 'sm')}Copy and open ${SELL_AT[k][0].split(' ')[0]}</button></div></li></ol>
        <div class="row wrap gap8 mt12"><button class="btn btn-ghost sm" data-cp="t">Copy title</button><button class="btn btn-ghost sm" data-cp="d">Copy description</button></div></section>`).join('')}
      <div class="sh-foot"><button class="btn btn-primary" data-close>Done</button></div>`;
    $('[data-close]', box).onclick = () => el.close();
    const copy = t => navigator.clipboard?.writeText(t).then(() => toast('Copied'), () => toast('Press and hold the text to copy it', 'info'));
    $$('[data-cp]', box).forEach(b => b.onclick = () => copy(b.dataset.cp === 't' ? l.title : l.description));
    $$('[data-save]', box).forEach(b => b.onclick = async () => {
      if (navigator.canShare?.({ files })) { try { return await navigator.share({ files }); } catch (x) { if (x.name === 'AbortError') return; } }
      files.forEach(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    });
    $$('[data-open]', box).forEach(b => b.onclick = async () => {
      const k = b.dataset.open; copy(text); window.open(SELL_AT[k][1], '_blank', 'noopener');
      try { const d = await api('sell-mark', { id: it.id, where: k, price: st.price }); if (d.xp) toast(`Listing mission done: +${d.xp} XP`); b.innerHTML = `${ic('check', 'sm')}Copied. Open again`; }
      catch (x) { toast(x.message, 'err'); }
    });
  };
  photos();
}

// ---------- Subscriptions ----------
const subRow = s => {
  const d = daysTo(s.due), soon = s.status !== 'cancelled' && s.remind && d <= s.remind;
  return `<button class="li" data-sub="${s.id}"><span class="tile-ic sm ${s.status === 'review' ? 'gold' : s.status === 'cancelled' ? '' : 'brand'}">${ic(SUB_IC[s.cat] || 'credit-card')}</span>
    <div class="grow" style="min-width:0"><div class="t ellipsis">${esc(s.name)}</div><div class="s">${s.status === 'cancelled' ? `Saving ${eur(yearlyOf(s))} a year` : `Renews ${inDays(d)} · ${dayName(s.due)}`}${s.status === 'review' ? ' · <span class="gold-ink">reviewing</span>' : ''}</div></div>
    ${soon ? `<span class="pill warn" title="Reminder">${ic('bell-ring')}</span>` : ''}<div class="v">${eurc(s.amount)}<small>${CYCLE[s.cycle]}</small></div></button>`;
};
V.subs = () => {
  const m = S.me, s = m.money.subs, live = liveSubs(), gone = m.subs.filter(x => x.status === 'cancelled'), next30 = live.filter(x => daysTo(x.due) <= 30);
  const cap = m.gold ? 0 : S.cfg.caps?.subsFree ?? 5;
  app.innerHTML = `${head('Subscriptions', 'Stop paying for things you don’t use.', `<button class="btn btn-primary sm" data-newsub>${ic('plus')}Add</button>`)}
  ${m.subs.length ? `<div class="dash"><div class="stack s16">
    ${glow(`You spend each month · ${CUR()}`, bigNum('subm', s.monthly), `That’s ${eur(s.yearly)} a year on ${s.count} subscription${s.count === 1 ? '' : 's'}.`,
      [['scissors', `${eur(s.saved)} saved a year`], ['trending-up', `${eur(s.potential)} could save`]])}
    ${cap ? `<p class="small muted">Free plan: ${live.length} of ${cap} subscriptions tracked. <a href="#" data-plan>Gold tracks unlimited.</a></p>` : ''}
    ${live.length ? catBars(live) : ''}
  </div><div class="stack s16">
    <section class="card"><div class="card-h"><h3>Renewing soon</h3><span class="muted small">next 30 days</span></div>${next30.length ? `<div class="list">${next30.map(subRow).join('')}</div>` : '<p class="muted small">Nothing renews in the next 30 days.</p>'}</section>
    <section class="card"><div class="card-h"><h3>All subscriptions</h3><span class="pill">${live.length}</span></div>${live.length ? `<div class="list">${live.map(subRow).join('')}</div>` : '<p class="muted small">No active subscriptions.</p>'}</section>
    ${gone.length ? `<section class="card"><details><summary class="card-h" style="margin:0;cursor:pointer;list-style:none"><h3>Cancelled</h3><span class="pill green">${eur(s.saved)} a year saved</span></summary><div class="list mt12">${gone.map(subRow).join('')}</div></details></section>` : ''}
  </div></div>`
  : `<section class="card empty"><span class="tile-ic brand">${ic('credit-card')}</span><h2>What do you pay for every month?</h2><p>Add your subscriptions to see what they cost you a year, get reminded before they renew, and cut the ones you don’t use.</p>
      <div class="row"><button class="btn btn-primary" data-newsub>${ic('plus')}Add your first one</button></div></section>`}
  <p class="note mt16">${ic('shield-check')}<span>You add subscriptions yourself. Sofa Money never connects to your bank and never cancels anything for you: you cancel with the company directly.</span></p>`;
  wireCommon();
};
function catBars(live) {
  const by = {}; live.forEach(s => { by[s.cat] = (by[s.cat] || 0) + yearlyOf(s); });
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]), max = rows[0][1] || 1, total = rows.reduce((t, r) => t + r[1], 0);
  return `<section class="card"><div class="card-h"><h3>Where it goes</h3><span class="muted small">per year</span></div><div class="bars" role="list">${rows.map(([c, v], i) =>
    `<div class="bar-row" role="listitem" tabindex="0" data-tip="<b>${esc(c)}</b>${eur(v)} a year · ${Math.round(v / total * 100)}% of your spend" aria-label="${esc(c)}: ${eur(v)} a year"><span class="bl">${ic(SUB_IC[c] || 'credit-card')}<span>${esc(c)}</span></span><span class="bt"><i style="width:${Math.max(2, v / max * 100)}%;animation-delay:${i * 60}ms"></i></span><span class="bv">${eur(v)}</span></div>`).join('')}</div></section>`;
}
function subSheet(s) {
  if (s === undefined) return;
  const cats = S.cfg.cats?.subs || Object.keys(SUB_IC), nm = new Date(); nm.setMonth(nm.getMonth() + 1);
  const isNew = !s, x = s || { name: '', cat: cats.includes('Other') ? 'Other' : cats[cats.length - 1], amount: '', cycle: 'month', due: ymdLocal(nm), next: ymdLocal(nm), remind: 3, status: 'active' };
  const off = x.status === 'cancelled';
  const el = sheet(`${sheetHead(isNew ? 'Add a subscription' : esc(x.name), isNew ? 'Anything you pay for again and again.' : `${eurc(x.amount)} ${CYCLE[x.cycle]} · ${eur(yearlyOf(x))} a year`)}
  ${!isNew && !off ? `<div class="banner info" style="margin-bottom:16px">${ic('calendar')}<div class="grow small">Next renewal <b>${dayName(x.due)}</b>, ${inDays(daysTo(x.due))}.</div></div>` : ''}
  ${off ? `<div class="banner info" style="margin-bottom:16px">${ic('party-popper')}<div class="grow small">Cancelled. You’re saving <b>${eur(yearlyOf(x))} a year</b>.</div></div>` : ''}
  <form class="stack" id="bf">
    <div><label for="bn">Name</label><input class="field" id="bn" list="svc" maxlength="60" value="${esc(x.name)}" placeholder="e.g. Netflix, gym, phone plan" required autocomplete="off"><datalist id="svc">${services().map(s => `<option value="${esc(s.name)}">`).join('')}</datalist>
      <p class="hint" id="bhint" hidden>${ic('sparkles', 'sm')} Usual price and next renewal filled in. Change them to match yours.</p></div>
    <div class="form-row"><div><label for="ba">Price</label><div class="prefix"><input class="field" id="ba" type="number" min="0.01" max="10000" step="0.01" inputmode="decimal" value="${x.amount}" required></div></div>
      <div><label for="bcy">Every</label><select class="field" id="bcy">${[['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([v, t]) => `<option value="${v}" ${x.cycle === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="form-row"><div><label for="bd">Next renewal</label><input class="field" id="bd" type="date" value="${x.due}" required></div>
      <div><label for="bc">Category</label><select class="field" id="bc">${cats.map(c => `<option ${c === x.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div></div>
    <div><label for="br">Remind me</label><select class="field" id="br">${[[0, 'Off'], [1, '1 day before'], [3, '3 days before'], [7, '1 week before'], [14, '2 weeks before (Gold)']].map(([v, t]) => `<option value="${v}" ${+x.remind === v ? 'selected' : ''} ${v === 14 && !S.me.gold ? 'disabled' : ''}>${t}</option>`).join('')}</select></div>
    ${!isNew && !off ? `<label class="check"><input type="checkbox" id="brv" ${x.status === 'review' ? 'checked' : ''}><span>I’m thinking of cancelling this</span></label>` : ''}
    <p class="err" id="berr"></p>
    <button class="btn btn-primary block">${isNew ? 'Add subscription' : 'Save changes'}</button>
  </form>
  ${isNew ? '' : `<div class="actions mt16">${off ? `<button class="act" data-a="restart">${ic('rotate-ccw')}I pay again</button>` : `<button class="act" data-a="cancel">${ic('scissors')}I cancelled it</button>`}
    <button class="act" data-a="cal" ${off ? 'disabled' : ''}>${ic('calendar-plus')}Add to calendar</button><button class="act danger" data-a="del">${ic('trash-2')}Delete</button></div>`}`);
  // typing a known service fills in its usual price, cycle and the next renewal (new subscriptions only, and only empty prices)
  $('#bn', el).oninput = e => {
    const s = services().find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase()); if (!s) return;
    const pp = s.plans[s.popular], hit = [s.name, s.cat, pp.price, pp.cycle];
    $('#bc', el).value = hit[1];
    if (!isNew || $('#ba', el).value) return;
    const d = new Date(); hit[3] === 'year' ? d.setFullYear(d.getFullYear() + 1) : d.setMonth(d.getMonth() + 1);
    $('#ba', el).value = hit[2]; $('#bcy', el).value = hit[3]; $('#bd', el).value = ymdLocal(d);
    ['#ba', '#bcy', '#bd'].forEach(k => { const f = $(k, el); f.classList.remove('filled'); void f.offsetWidth; f.classList.add('filled'); });
    $('#bhint', el).hidden = false; FX.play('tick'); FX.buzz(6);
  };
  const save = async (sub, msg) => { const d = await api('sub-save', { id: s?.id, sub }); if (d.xp) toast(`Mission done: +${d.xp} XP`); else if (msg) toast(msg); el.close(true); rerender(); return d; };
  $('#bf', el).onsubmit = async e => {
    e.preventDefault(); const b = e.submitter; busy(b, true); $('#berr', el).textContent = '';
    const sub = { name: $('#bn', el).value, amount: +$('#ba', el).value, cycle: $('#bcy', el).value, cat: $('#bc', el).value, remind: +$('#br', el).value };
    if (isNew || $('#bd', el).value !== x.due) sub.next = $('#bd', el).value;   // keep the original renewal day unless it was changed
    if ($('#brv', el)) sub.status = $('#brv', el).checked ? 'review' : 'active';
    try { await save(sub, isNew ? 'Subscription added' : 'Saved'); } catch (x2) { $('#berr', el).textContent = x2.message; busy(b, false); }
  };
  const A = {
    cancel: async () => { try { await save({ status: 'cancelled' }); celebrate(true, 'cash'); toast(`Nice. That’s ${eur(yearlyOf(x))} a year back in your pocket.`); } catch (x2) { toast(x2.message, 'err'); } },
    restart: async () => { try { await save({ status: 'active' }, 'Moved back to active'); } catch (x2) { toast(x2.message, 'err'); } },
    cal: () => { ics(x); toast('Calendar file downloaded. Open it to add the reminder.'); },
    del: async () => {
      if (!await confirmBox(`Delete ${x.name}?`, 'It will be removed from your list and your totals.', 'Delete', true)) return;
      try { await api('sub-remove', { id: x.id }); toast('Deleted'); el.close(true); rerender(); } catch (x2) { toast(x2.message, 'err'); }
    },
  };
  $$('[data-a]', el).forEach(b => b.onclick = () => A[b.dataset.a]());
}
// a calendar file with a repeating event and an alarm, so the phone's own calendar reminds you
function ics(s) {
  const t = v => String(v).replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n'), day = +s.due.slice(8);
  // shortcut: renewals on the 29th-31st show on the last day of each month in the calendar
  const rule = s.cycle === 'week' ? 'FREQ=WEEKLY' : s.cycle === 'year' ? 'FREQ=YEARLY' : day > 28 ? 'FREQ=MONTHLY;BYMONTHDAY=-1' : 'FREQ=MONTHLY';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sofa Money//Renewals//EN', 'BEGIN:VEVENT', `UID:sub-${s.id}@sofamoney`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${s.due.replace(/-/g, '')}`, `SUMMARY:${t(s.name)} renews (${t(eurc(s.amount))})`, `RRULE:${rule}`, 'DESCRIPTION:From Sofa Money. Still using it?'];
  if (s.remind) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-P${s.remind}D`, `DESCRIPTION:${t(s.name)} renews in ${s.remind} day${s.remind > 1 ? 's' : ''}`, 'END:VALARM');
  L.push('END:VEVENT', 'END:VCALENDAR');
  download(L.join('\r\n'), `${s.name.replace(/[^\w]+/g, '-').toLowerCase() || 'renewal'}-renewal.ics`, 'text/calendar');
}

// ---------- Goals ----------
const goalCard = g => `<section class="card"><div class="row" style="align-items:flex-start">${ring(g.saved / g.target, g.done)}<div class="grow" style="min-width:0"><h3 class="ellipsis">${esc(g.name)}</h3>
  <p class="muted small mt4"><b class="tnum" style="color:var(--text)">${eurc(g.saved)}</b> of ${eurc(g.target)}${g.done ? ` · reached ${ago(g.doneAt)}` : ` · ${eurc(g.target - g.saved)} to go`}</p></div>
  <button class="icon-btn" data-goal="${g.id}" aria-label="Edit ${esc(g.name)}">${ic('pencil')}</button></div>
  <div class="row mt16">${g.done ? '' : `<button class="btn btn-primary sm grow" data-dep="${g.id}">${ic('plus')}Add money</button>`}${g.saved > 0 ? `<button class="btn btn-secondary sm ${g.done ? 'grow' : ''}" data-wd="${g.id}">Take out</button>` : ''}</div></section>`;
V.goals = () => {
  const m = S.me, open = m.goals.filter(g => !g.done), done = m.goals.filter(g => g.done);
  app.innerHTML = `${head('Savings goals', 'Put money aside for the things you want.', `<button class="btn btn-primary sm" data-newgoal>${ic('plus')}New goal</button>`)}
  ${m.goals.length ? `${glow(`Saved towards your goals · ${CUR()}`, bigNum('goals', m.money.goals.saved), `${m.goals.length} goal${m.goals.length === 1 ? '' : 's'}${m.money.goals.done ? ` · ${m.money.goals.done} reached` : ''}`)}
    ${open.length ? `<div class="grid g2">${open.map(goalCard).join('')}</div>` : '<p class="muted">All your goals are reached. Time for a new one?</p>'}
    ${done.length ? `<h3 class="menu-title">Reached</h3><div class="grid g2">${done.map(goalCard).join('')}</div>` : ''}`
  : `<section class="card empty"><span class="tile-ic gold">${ic('piggy-bank')}</span><h2>What are you saving for?</h2><p>A trip, a new phone, a rainy-day fund. Set a target and add to it as you sell and save.</p><div class="row"><button class="btn btn-primary" data-newgoal>${ic('plus')}Set a goal</button></div></section>`}
  <p class="note mt16">${ic('info')}<span>Sofa Money doesn’t hold or move money. Goals are a tracker: add what you’ve put aside yourself.</span></p>`;
  $$('[data-goal]', app).forEach(b => b.onclick = () => goalSheet(S.me.goals.find(g => g.id === b.dataset.goal)));
  wireCommon();
};
function goalSheet(g) {
  const isNew = !g;
  const el = sheet(`${sheetHead(isNew ? 'New savings goal' : 'Edit goal')}
  <form class="stack" id="gf"><div><label for="gn">What are you saving for?</label><input class="field" id="gn" maxlength="50" value="${esc(g?.name || '')}" placeholder="e.g. Weekend away" required></div>
    <div><label for="gt">Target</label><div class="prefix"><input class="field" id="gt" type="number" min="1" step="1" inputmode="decimal" value="${g?.target || ''}" required></div></div>
    <p class="err" id="gerr"></p><button class="btn btn-primary block">${isNew ? 'Create goal' : 'Save'}</button></form>
  ${isNew ? '' : `<button class="btn btn-danger block mt12" data-del>${ic('trash-2')}Delete goal</button>`}`);
  $('#gf', el).onsubmit = async e => {
    e.preventDefault(); const b = e.submitter; busy(b, true);
    try { await api('goal-save', { id: g?.id, goal: { name: $('#gn', el).value, target: +$('#gt', el).value } }); toast(isNew ? 'Goal created' : 'Saved'); el.close(true); if (S.view === 'goals') rerender(); else go('goals'); }
    catch (x) { $('#gerr', el).textContent = x.message; busy(b, false); }
  };
  if (!isNew) $('[data-del]', el).onclick = async () => {
    if (!await confirmBox(`Delete ${g.name}?`, 'The goal and its history will be removed.', 'Delete', true)) return;
    try { await api('goal-remove', { id: g.id }); toast('Goal deleted'); el.close(true); rerender(); } catch (x) { toast(x.message, 'err'); }
  };
}
function depositSheet(g, out) {
  if (!g) return;
  const el = sheet(`${sheetHead(out ? 'Take money out' : 'Add money', `${esc(g.name)} · ${eurc(g.saved)} of ${eurc(g.target)}`)}
  <form class="stack" id="df"><div><label for="da">Amount</label><div class="prefix"><input class="field" id="da" type="number" min="0.01" ${out ? `max="${g.saved}"` : ''} step="0.01" inputmode="decimal" required></div></div>
    ${out ? '' : `<div class="row wrap gap8">${[5, 10, 20, 50].map(v => `<button type="button" class="chip" data-v="${v}">+${eur(v)}</button>`).join('')}${g.target - g.saved > 0 ? `<button type="button" class="chip" data-v="${Math.round((g.target - g.saved) * 100) / 100}">The rest (${eurc(g.target - g.saved)})</button>` : ''}</div>`}
    <p class="err" id="derr"></p><button class="btn btn-primary block">${out ? 'Take out' : 'Add to goal'}</button></form>`);
  $$('[data-v]', el).forEach(b => b.onclick = () => { $('#da', el).value = b.dataset.v; });
  $('#df', el).onsubmit = async e => {
    e.preventDefault(); const b = e.submitter; busy(b, true);
    try {
      const d = await api('goal-add', { id: g.id, amount: +$('#da', el).value * (out ? -1 : 1) });
      el.close(true); rerender();
      if (d.reached) { celebrate(true); toast(`Goal reached: ${g.name}!`); } else { FX.play(out ? 'tick' : 'success'); FX.buzz(10); toast(d.xp ? `Added. Mission done: +${d.xp} XP` : out ? 'Taken out' : 'Added'); }
    } catch (x) { $('#derr', el).textContent = x.message; busy(b, false); }
  };
}

// ---------- Level Up ----------
V.level = () => {
  const m = S.me, r = m.rank, span = r.next ? r.next.at - r.min : 1, pct = r.next ? Math.min(100, (m.xp - r.min) / span * 100) : 100, c = m.checkin;
  const got = m.achievements.filter(a => a.done).length;
  app.innerHTML = `${head('Level Up', 'Earn XP for real progress. Checked sales count the most.')}
  ${glow(`${esc(r.name)} · Your XP`, bigNum('xp', m.xp, 'n'), r.next ? `${num(r.next.at - m.xp)} XP to ${esc(r.next.name)}` : 'Top rank reached.', [['flame', `${m.streak.count}-day streak`], ['award', `${got} of ${m.achievements.length} achievements`]])}
  <div class="dash"><div class="stack s16">
    <section class="card"><div class="rank-card"><span class="rank-medal">${ic('trophy')}</span><div class="grow"><p class="muted small">Your rank</p><h2>${esc(r.name)}</h2>
      <p class="muted small mt4">${r.next ? `${num(r.next.at - m.xp)} XP to ${esc(r.next.name)}` : 'Top rank reached.'}</p></div></div>
      <div class="meter gold lg mt12" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress to next rank"><i data-w="${pct}"></i></div>
      <div class="ladder" aria-hidden="true">${m.ranks.map(([n], i) => `<span class="${i < r.index ? 'past' : i === r.index ? 'on' : ''}" title="${esc(n)}"></span>`).join('')}</div>
      <p class="small muted mt12">Sales XP <b>${num(m.saleXp)}</b> counts on the leaderboard (1 XP for every €1 of checked sales). Bonus XP <b>${num(m.missionXp)}</b> from missions and check-ins counts for your rank only.${m.gold ? ' Sofa Gold doubles your bonus XP.' : ''}</p></section>
    <section class="card"><div class="card-h"><h3>Today’s missions</h3><span class="pill">${m.missions.filter(x => x.done).length} of ${m.missions.length} done</span></div>${missionsHtml()}</section>
  </div><div class="stack s16">
    <section class="card"><div class="card-h"><h3>Daily check-in</h3><span class="chip">${ic('flame')}${m.streak.count}-day streak</span></div>
      <div class="track">${c.xp.map((x, i) => { const n = i + 1, cls = n <= c.done ? 'done' : !c.claimed && n === c.done + 1 ? 'next' : ''; return `<div class="d ${cls} ${n === 7 ? 'big' : ''}"><i>${n <= c.done ? ic('check', 'sm') : n === 7 ? ic('gift', 'sm') : n}</i>+${x * (m.gold ? 2 : 1)}</div>`; }).join('')}</div>
      ${c.claimed ? `<p class="small muted">${ic('circle-check', 'sm')} Checked in today. See you tomorrow.</p>` : c.canStart ? `<button class="btn btn-primary block" data-checkin>Check in</button>` : '<p class="small muted">Check-ins start tomorrow, or link Google or email in Profile to start today.</p>'}
      <p class="small muted mt12">Day 7 gives 10 XP, then it starts again. Miss a day and you go back to day 1. Your best streak: ${m.streak.best} days.</p></section>
    <div class="card menu"><a class="li" href="#board"><span class="tile-ic sm brand">${ic('users')}</span><div class="grow"><div class="t">Leaderboard</div><div class="s">This week: ${num(m.weekXp)} XP${m.crown ? ` · #${m.crown} this week` : ''}</div></div>${ic('chevron-right', 'chev')}</a>
      <button class="li" data-sales><span class="tile-ic sm brand">${ic('receipt')}</span><div class="grow"><div class="t">Your sales</div><div class="s">Send in a sale for XP</div></div>${ic('chevron-right', 'chev')}</button></div>
  </div>
  <section class="card full"><div class="card-h"><h3>Achievements</h3><span class="pill gold">${got} of ${m.achievements.length}</span></div>
    <div class="ach">${m.achievements.map(a => `<div class="ach-c ${a.done ? 'done' : ''}"><span class="tile-ic">${ic(a.done ? ACH_IC[a.icon] || 'award' : 'lock')}</span><div><div class="t">${esc(a.title)}</div><div class="s">${esc(a.how)}</div></div>
      ${a.done ? `<span class="pill green" style="align-self:flex-start">${ic('check')}Unlocked</span>` : `<div class="meter" role="progressbar" aria-label="${esc(a.title)} progress" aria-valuenow="${a.have}" aria-valuemin="0" aria-valuemax="${a.need}"><i data-w="${a.have / a.need * 100}"></i></div><span class="tiny muted">${num(a.have)} / ${num(a.need)}</span>`}</div>`).join('')}</div></section>
  </div>`;
  $('[data-sales]', app).onclick = salesSheet;
  wireCommon();
};

// ---------- Leaderboard ----------
V.board = async () => {
  app.innerHTML = `${back('#level', 'Level Up')}${head('Leaderboard', 'Ranked by XP from real, checked sales. Top 3 this week get a crown.', '<span class="live">LIVE</span>')}<div class="sk" style="height:300px"></div>`;
  const draw = d => {
    if (S.view !== 'board') return;
    const list = S.boardTab === 'week' ? d.week : d.all;
    const row = r => `<li class="${r.me ? 'me' : ''} ${r.pos <= 3 ? 'top' : ''}"><span class="pos">${r.pos}</span><span class="ellipsis">${r.crown ? `<span class="${r.s?.fx ? 'wobble' : ''}" title="#${r.crown} this week">${ic('crown', 'sm')}</span> ` : ''}${nickHtml(r.nick, r.s)}${r.gold ? ' <span class="gold-badge">Gold</span>' : ''}</span><span class="xp">${num(S.boardTab === 'week' ? r.wxp : r.xp)} XP</span></li>`;
    app.innerHTML = `${back('#level', 'Level Up')}${head('Leaderboard', 'Ranked by XP from real, checked sales. Top 3 this week get a crown.', '<span class="live">LIVE</span>')}
    ${d.mine ? glow(S.boardTab === 'week' ? 'Your place this week' : 'Your place of all time', `<div class="rh-num">#${num(d.mine.pos)}</div>`, `out of ${num(d.total)} · ${num(S.boardTab === 'week' ? d.mine.wxp : d.mine.xp)} XP`, [['crown', 'Top 3 this week get a crown']]) : ''}
    <div class="seg" role="tablist" style="max-width:360px;margin-bottom:16px"><button role="tab" data-t="week" aria-selected="${S.boardTab === 'week'}">This week</button><button role="tab" data-t="all" aria-selected="${S.boardTab === 'all'}">All time</button></div>
    <div class="grid g2"><section class="card" style="padding:8px 14px">${list.length ? `<ol class="lb">${list.map(row).join('')}</ol>` : '<p class="muted" style="padding:14px 4px">No checked sales yet this week. Sell something and take the crown.</p>'}</section>
    ${d.mine ? `<section class="card" style="padding:8px 14px;align-self:start"><p class="muted small" style="margin:10px 6px">You, out of ${d.total}</p><ol class="lb">${row(d.mine)}</ol></section>` : ''}</div>`;
    $$('[data-t]', app).forEach(b => b.onclick = () => { S.boardTab = b.dataset.t; draw(d); });
  };
  const load = async () => { try { draw(await api('board')); } catch {} };
  await load();
  clearInterval(S.timer); S.timer = setInterval(load, 15000);   // live while this page is open
};

// ---------- Profile ----------
const menuRow = (href, icon, t, s) => `<a class="li" href="${href}"><span class="tile-ic sm brand">${ic(icon)}</span><div class="grow"><div class="t">${t}</div><div class="s">${s}</div></div>${ic('chevron-right', 'chev')}</a>`;
const menuBtn = (key, icon, t, s) => `<button class="li" data-menu="${key}"><span class="tile-ic sm brand">${ic(icon)}</span><div class="grow"><div class="t">${t}</div><div class="s">${s}</div></div>${ic('chevron-right', 'chev')}</button>`;
V.me = () => {
  const m = S.me;
  app.innerHTML = `${head('Profile')}
  <section class="rhero sm me-hero"><button class="avatar lg av-edit" id="avatar" aria-label="Change profile picture">${avatarIn(m)}<span class="av-cam">${ic('camera')}</span></button><h2 class="ellipsis">${nickHtml(m.nick, m.everGold ? m.style : null)}</h2>
    <div class="row gap8 mt8 wrap" style="justify-content:center">${m.gold ? '<span class="gold-badge">Sofa Gold</span>' : '<span class="rh-tag">Free plan</span>'}<span class="rh-tag">${ic('trophy')}${esc(m.rank.name)}</span></div>
    <div class="rh-chips"><span>${ic('sparkles')}${num(m.xp)} XP</span><span>${ic('banknote')}${eurc(m.sold)} sold</span><span>${ic('flame')}Best ${m.streak.best} day${m.streak.best === 1 ? '' : 's'}</span></div></section>
  ${goldCard(m)}
  <div class="grid g2 mt8"><div><h3 class="menu-title">Your progress</h3>
    <div class="card menu">${menuRow('#level', 'trophy', 'Level Up', 'Missions, streaks and achievements')}${menuRow('#goals', 'piggy-bank', 'Savings goals', m.goals.length ? `${m.goals.length} goal${m.goals.length === 1 ? '' : 's'}` : 'Set your first goal')}${menuRow('#board', 'users', 'Leaderboard', 'Ranked by checked sales')}</div></div>
  <div><h3 class="menu-title">Settings</h3>
    <div class="card menu">${menuBtn('account', 'circle-user-round', 'Account', 'Nickname and ways to sign in')}${menuBtn('country', 'map-pin', 'Country and money', `${country()[2]} ${country()[1]} · ${CUR()}`)}${menuBtn('look', 'palette', 'Look and feel', 'Theme, sounds and vibration')}${menuBtn('notify', 'bell', 'Reminders', 'Renewals and daily missions')}${menuBtn('plan', 'crown', 'Membership', m.gold ? 'Sofa Gold' : 'Free plan · see Gold')}${menuBtn('privacy', 'shield-check', 'Privacy and data', 'Download or delete your data')}${menuBtn('help', 'circle-help', 'Help', 'Questions and contact')}</div></div></div>
  <div class="row mt24" style="justify-content:center"><button class="btn btn-ghost" id="out">${ic('log-out')}Sign out</button></div>
  <p class="foot"><a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a> · Sofa Money ${VERSION}<br>Part of Project 307 · Navan, Ireland</p>`;
  const M = { country: countrySheet, account: accountSheet, notify: notifySheet, look: lookSheet, plan: planSheet, privacy: privacySheet, help: helpSheet };
  $$('[data-menu]', app).forEach(b => b.onclick = () => M[b.dataset.menu]());
  $('#avatar').onclick = avatarSheet;
  $('#out').onclick = async () => { if (await confirmBox('Sign out?', 'You can sign back in any time with your nickname and password, Google or email.', 'Sign out')) signOut(); };
};
async function salesSheet() {
  const el = sheet(`${sheetHead('Your sales', 'Sold something? Send it in. The team checks it, then you get 1 XP for every €1.')}<div id="sl"><div class="sk" style="height:120px"></div></div><button class="btn btn-primary block mt16" data-new>${ic('plus')}Send in a sale</button>`);
  $('[data-new]', el).onclick = () => { el.close(true); saleSheet(); };
  try {
    const { sales } = await api('sales'), st = { pending: ['gold', 'Being checked'], approved: ['green', 'Approved'], refused: ['red', 'Not approved'] };
    $('#sl', el).innerHTML = sales.length ? `<div class="list">${sales.map(s => `<div class="li"><span class="tile-ic sm">${ic('receipt')}</span><div class="grow"><div class="t">${esc(s.item)}</div><div class="s">${eurc(s.price)} · ${esc(s.where)} · ${esc(s.date)}${s.note ? ' · ' + esc(s.note) : ''}</div></div><span class="pill ${st[s.status][0]}">${s.status === 'approved' ? '+' + s.xp + ' XP' : st[s.status][1]}</span></div>`).join('')}</div>` : '<p class="muted">No sales sent in yet.</p>';
  } catch (x) { $('#sl', el).innerHTML = `<p class="err">${esc(x.message)}</p>`; }
}
function saleSheet(pre = {}) {
  const d = new Date().toISOString().slice(0, 10);
  const el = sheet(`${sheetHead('Send in a sale', 'Send a screenshot of the sale. The team checks it, then you get 1 XP for every euro.')}
  <form class="stack" id="sf">
    <div><label for="si">What did you sell?</label><input class="field" id="si" maxlength="80" value="${esc(pre.item || '')}" required></div>
    <div class="form-row"><div><label for="sp">Sold for</label><div class="prefix"><input class="field" id="sp" type="number" min="1" step="0.01" inputmode="decimal" value="${pre.price || ''}" required></div></div>
      <div><label for="sd">Day sold</label><input class="field" id="sd" type="date" max="${d}" value="${d}" required></div></div>
    <div><label for="sw">Where?</label><input class="field" id="sw" list="sites" maxlength="60" placeholder="eBay, Vinted, Facebook Marketplace…" required><datalist id="sites"><option>eBay</option><option>Vinted</option><option>Facebook Marketplace</option><option>In person</option></datalist></div>
    <div><label for="ss">Screenshot of the sale</label><input class="field" id="ss" type="file" accept="image/*" required></div>
    <p class="note">${ic('lock')}<span>Only the team that checks sales sees your screenshot, and it’s deleted once checked. Cover any address or phone number first.</span></p>
    <p class="err" id="serr"></p><button class="btn btn-primary block" id="sgo">Send for checking</button>
  </form>`);
  $('#sf', el).onsubmit = async e => {
    e.preventDefault(); const btn = $('#sgo', el), f = $('#ss', el).files[0]; $('#serr', el).textContent = ''; if (!f) return;
    busy(btn, true);
    try {
      const img = await shrink(f, 1600);
      await api('sale', { item: $('#si', el).value, price: $('#sp', el).value, date: $('#sd', el).value, where: $('#sw', el).value, proof: img.data, proofType: img.type });
      el.close(true); toast('Sent. The team will check it soon.'); rerender();
    } catch (x) { $('#serr', el).textContent = x.message; busy(btn, false); }
  };
}
function accountSheet() {
  const m = S.me, l = m.login;
  const el = sheet(`${sheetHead('Account')}
  <div class="stack"><div><label for="nk">Nickname (the only thing other people see)</label><div class="row"><input class="field" id="nk" value="${esc(m.nick)}" maxlength="20"><button class="btn btn-secondary" id="nkgo">Save</button></div><p class="err" id="nkerr"></p></div>
    <div><div class="label">Ways to sign in</div><p class="small muted">Add more than one so you never get locked out.</p>
      <div class="list mt8"><div class="li"><span class="tile-ic sm">${ic('lock')}</span><div class="grow t">Nickname and password</div>${l.password ? `<span class="pill green">${ic('check')}On</span>` : '<button class="btn btn-secondary sm" id="addpw">Add</button>'}</div>
      ${S.cfg.email ? `<div class="li"><span class="tile-ic sm">${ic('mail')}</span><div class="grow t">Email code</div>${l.email ? `<span class="pill green">${ic('check')}On</span>` : '<button class="btn btn-secondary sm" id="addem">Add</button>'}</div>` : ''}
      ${S.cfg.google ? `<div class="li"><span class="tile-ic sm">${ic('circle-user-round')}</span><div class="grow t">Google</div>${l.google ? `<span class="pill green">${ic('check')}On</span>` : '<div id="gl"></div>'}</div>` : ''}</div></div>
    <div id="linkbox" class="stack s8"></div></div>`);
  const redo = () => { el.close(true); accountSheet(); };
  $('#nkgo', el).onclick = async () => { $('#nkerr', el).textContent = ''; try { await api('nick', { nick: $('#nk', el).value }); toast('Nickname saved'); rerender(); } catch (x) { $('#nkerr', el).textContent = x.message; } };
  const box = $('#linkbox', el);
  if ($('#addpw', el)) $('#addpw', el).onclick = () => {
    box.innerHTML = `<label for="np">New password (8+). You sign in with your nickname and this.</label><input class="field" id="np" type="password" autocomplete="new-password"><button class="btn btn-primary" id="npgo">Save password</button><p class="err" id="lerr"></p>`;
    $('#npgo', el).onclick = async () => { try { await api('set-password', { password: $('#np', el).value }); toast('Password saved'); redo(); } catch (x) { $('#lerr', el).textContent = x.message; } };
  };
  if ($('#addem', el)) $('#addem', el).onclick = () => {
    box.innerHTML = `<label for="le">Email</label><input class="field" id="le" type="email" autocomplete="email"><button class="btn btn-secondary" id="lego">Email me a code</button><p class="err" id="lerr"></p>`;
    $('#lego', el).onclick = async () => {
      const email = $('#le', el).value;
      try {
        await api('email-start', { email });
        box.innerHTML = `<label for="lc">Code from the email</label><input class="field tnum" id="lc" inputmode="numeric" maxlength="6"><button class="btn btn-primary" id="lcgo">Link email</button><p class="err" id="lerr"></p>`;
        $('#lcgo', el).onclick = async () => { try { await api('email-verify', { email, code: $('#lc', el).value }); toast('Email linked'); redo(); } catch (x) { $('#lerr', el).textContent = x.message; } };
      } catch (x) { $('#lerr', el).textContent = x.message; }
    };
  };
  if ($('#gl', el)) googleButton($('#gl', el), async cred => { try { await api('google', { credential: cred }); toast('Google linked'); redo(); } catch (x) { toast(x.message, 'err'); } });
}
function notifySheet() {
  const p = S.me.prefs, sw = (k, t, s) => `<label class="li" style="cursor:pointer"><div class="grow"><div class="t">${t}</div><div class="s">${s}</div></div><span class="switch"><input type="checkbox" data-p="${k}" ${p[k] ? 'checked' : ''}><i></i></span></label>`;
  const el = sheet(`${sheetHead('Reminders')}
  <div class="list">${sw('renewals', 'Renewal reminders', 'Show a reminder in the app before a subscription renews')}${sw('missions', 'Daily missions', 'Show today’s missions on Home')}</div>
  <div class="banner info mt16">${ic('calendar-plus')}<div class="grow small"><b>Want a reminder on your phone?</b> Open any subscription and tap <b>Add to calendar</b>. Your calendar app will remind you before it renews.</div></div>
  <p class="note mt12">${ic('info')}<span>Push notifications and email reminders are coming later.</span></p>`);
  $$('[data-p]', el).forEach(i => i.onchange = async () => { try { await api('prefs', { prefs: { [i.dataset.p]: i.checked } }); toast('Saved'); rerender(); } catch (x) { i.checked = !i.checked; toast(x.message, 'err'); } });
}
function lookSheet() {
  const m = S.me, st = S.cfg.styles || { themes: {}, colors: {}, fonts: {} }, g = m.everGold;
  const opts = (list, cur, key) => Object.entries(list).map(([id, o]) => `<button class="opt ${cur === id ? 'on' : ''}" data-k="${key}" data-v="${id}" ${!o.free && !g ? 'disabled' : ''} aria-pressed="${cur === id}">${key === 'theme' ? `<span class="swatch" style="background:${THEME_SW[id] || '#fff'}"></span>` : ''}${key === 'color' ? `<i class="sw nc-${id}"></i>` : ''}${key === 'font' ? `<span class="nf-${id}">Aa</span>` : ''}<span class="grow">${esc(o.name)}</span>${!o.free && !g ? ic('lock', 'sm') : ''}</button>`).join('');
  const el = sheet(`${sheetHead('Look and feel', g ? 'Your Gold looks are yours for good.' : 'Light and dark are free. The rest come with Sofa Gold.')}
  <div class="stack s20"><div><div class="label">Sound and touch</div><div class="list">${FEEL.map(([k, t, d]) => swRow(k, t, d, S.me.prefs[k] !== false)).join('')}</div></div>
    <div><div class="label">Theme</div><div class="opts">${opts(st.themes, m.style.theme, 'theme')}</div></div>
    <div><div class="row between"><div class="label" style="margin:0">Your nickname style</div>${g ? '<span class="pill gold">Unlocked</span>' : '<span class="gold-badge">Gold</span>'}</div><p class="small muted mt4">Shows next to your nickname on the leaderboard.</p>
      <div class="preview-nick mt8">${nickHtml(m.nick, g ? m.style : null)}</div></div>
    <div><div class="label">Colour</div><div class="opts">${opts(st.colors, m.style.color, 'color')}</div></div>
    <div><div class="label">Font</div><div class="opts">${opts(st.fonts, m.style.font, 'font')}</div></div>
    <label class="check"><input type="checkbox" id="fx" ${m.style.fx ? 'checked' : ''} ${g ? '' : 'disabled'}><span>Reactive badges: shine when tapped, pulse on rank-up, wobbling crown in the weekly top 3</span></label>
    <p class="err" id="sterr"></p>
    <button class="btn btn-ghost sm" id="tour" style="align-self:flex-start">${ic('sparkles', 'sm')}Show me the welcome again</button></div>`, { wide: true });
  loadFonts(Object.keys(st.fonts));
  const save = async patch => { $('#sterr', el).textContent = ''; try { await api('style', { style: { ...S.me.style, ...patch } }); applyTheme(); rerender();
      $$('.opt', el).forEach(o => { const on = S.me.style[o.dataset.k] === o.dataset.v; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); });
      $('.preview-nick', el).innerHTML = nickHtml(S.me.nick, S.me.everGold ? S.me.style : null); } catch (x) { $('#sterr', el).textContent = x.message; } };
  $$('.opt', el).forEach(b => b.onclick = () => save({ [b.dataset.k]: b.dataset.v }));
  $('#fx', el).onchange = e => save({ fx: e.target.checked });
  $('#tour', el).onclick = () => { el.close(true); onboarding(); };
  $$('[data-o]', el).forEach(i => i.onchange = async () => { const k = i.dataset.o; setFeel(k, i.checked); try { await api('prefs', { prefs: { [k]: i.checked } }); } catch (x) { i.checked = !i.checked; setFeel(k, i.checked); toast(x.message, 'err'); } });
}
const THEME_SW = { auto: 'linear-gradient(135deg,#fff 50%,#111C17 50%)', light: '#FFFFFF', dark: '#111C17', gold: 'linear-gradient(135deg,#FAF7F0,#E9D49B)', midnight: '#111827', velvet: 'linear-gradient(135deg,#0C2018,#D6B66C)', neon: '#17181B' };
function planSheet() {
  const m = S.me; if (!m) return;
  const lim = S.cfg.limits || {}, ai = lim.goldMonth || m.aiMonth || 15;
  const rows = [['AI scans (room or item)', lim.freeEvery ? `1 every ${lim.freeEvery} days` : '—', `${ai} a month`], ['AI listings (photos, text, price)', lim.listFree ? `${lim.listFree} a day` : '—', 'Shared with scans'],
    ['My Stuff, marking things sold', 'Yes', 'Yes'], ['Sale fees', 'None', 'None'], ['Subscriptions tracked', '5', 'Unlimited'],
    ['Savings goals', 'Yes', 'Yes'], ['Renewal reminders', '1, 3 or 7 days before', 'Also 2 weeks before'], ['Bonus XP', 'Normal', 'Double'], ['Themes and nickname styles', 'Light and dark', 'All, yours for good']];
  const paid = m.gold && !m.goldTrial, canTry = !m.gold && !m.trialUsed && !native && S.cfg.gold;
  const el = sheet(`${sheetHead(m.gold ? 'Sofa Gold' : 'Membership', paid ? `Gold until ${new Date(m.goldUntil).toLocaleDateString('en-IE')}. Renews until you cancel.` : m.gold ? `Free Gold day until ${new Date(m.goldUntil).toLocaleString('en-IE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. Keep it by going Gold.` : 'You’re on the free plan.')}
  <table class="plan-table"><thead><tr><th scope="col"><span class="sr">Feature</span></th><th scope="col">Free</th><th scope="col">Gold</th></tr></thead>
    <tbody>${rows.map(([f, a, b]) => `<tr><td>${f}</td><td>${a === 'Yes' ? ic('check') : a}</td><td><b>${b === 'Yes' ? ic('check') : b}</b></td></tr>`).join('')}</tbody></table>
  <div class="mt16">${canTry ? `<button class="btn btn-secondary block" id="trial">${ic('sparkles')}Try Gold free for 1 day</button><p class="small muted center mt8">Sign in with Google to start. One free day per Google account, no card needed.</p><div id="trialg" class="center mt8"></div><div class="or mt12">or</div>` : ''}
    ${paid ? (native ? '' : `<button class="btn btn-secondary block" id="portal">Manage or cancel Gold</button>`)
    : native ? '<p class="muted small">Sofa Gold is coming to the app soon.</p>'
    : S.cfg.gold ? `<p class="small muted">${S.cfg.goldPrice ? esc(S.cfg.goldPrice) + ', ' : ''}monthly subscription, cancel any time. You see the price before you pay.</p><button class="btn btn-gold block mt12" id="buy">${ic('crown')}Go Gold</button>`
    : `<button class="btn btn-secondary block" disabled>Sofa Gold is coming soon</button>`}</div>`, { wide: true });
  if ($('#buy', el)) $('#buy', el).onclick = async e => { busy(e.currentTarget, true); try { location.href = (await api('checkout')).url; } catch (x) { toast(x.message, 'err'); busy(e.currentTarget, false); } };
  const startTrial = async () => { try { const d = await api('trial'); S.me = d.me; el.close(true); toast('Your free Sofa Gold day has started. Enjoy!'); celebrate(true); rerender(); } catch (x) { toast(x.message, 'err'); } };
  if ($('#trial', el)) $('#trial', el).onclick = async e => {
    if (m.login?.google || !S.cfg.google) return startTrial();
    e.currentTarget.hidden = true; googleButton($('#trialg', el), async cred => { try { const d = await api('google', { credential: cred }); if (d.me) S.me = d.me; await startTrial(); } catch (x) { toast(x.message, 'err'); } });
  };
  if ($('#portal', el)) $('#portal', el).onclick = async () => { try { location.href = (await api('portal')).url; } catch (x) { toast(x.message, 'err'); } };
}
function privacySheet() {
  const el = sheet(`${sheetHead('Privacy and data')}
  <div class="list">
    <div class="li"><span class="tile-ic sm">${ic('package')}</span><div class="grow"><div class="t">In your account</div><div class="s">Your nickname, My Stuff, subscriptions, goals, XP and sales. Never your bank details.</div></div></div>
    <div class="li"><span class="tile-ic sm">${ic('camera')}</span><div class="grow"><div class="t">Photos</div><div class="s">Used for the scan, then dropped. We keep a fingerprint so the same photo can’t earn XP twice.</div></div></div>
    <div class="li"><span class="tile-ic sm">${ic('smartphone')}</span><div class="grow"><div class="t">On this device only</div><div class="s">Item thumbnails and your theme choice.</div></div></div></div>
  <div class="stack s8 mt16"><button class="btn btn-secondary" id="exp">${ic('download')}Download my data</button><a class="btn btn-ghost" href="/privacy.html">Read the privacy policy</a>
    <button class="btn btn-danger" id="del">${ic('trash-2')}Delete my account and data</button></div>`);
  $('#exp', el).onclick = async () => { try { download(JSON.stringify(await api('export'), null, 2), 'sofa-money-my-data.json', 'application/json'); toast('Downloaded'); } catch (x) { toast(x.message, 'err'); } };
  $('#del', el).onclick = () => {
    el.close(true);
    const d = sheet(`${sheetHead('Delete your account?', 'This removes your account, XP, My Stuff, subscriptions, goals and sales for good. It can’t be undone.')}
      <form class="stack" id="df"><div><label for="dt">Type DELETE to confirm</label><input class="field" id="dt" autocomplete="off" autocapitalize="characters"></div><p class="err" id="derr"></p>
      <div class="sh-foot"><button type="button" class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-danger">Delete everything</button></div></form>`);
    $('#df', d).onsubmit = async e => {
      e.preventDefault(); const b = e.submitter; busy(b, true);
      try { await api('delete', { confirm: $('#dt', d).value.trim() }); d.close(true); Object.keys(localStorage).filter(k => k.startsWith('sm_t_')).forEach(k => store.set(k, null)); signOut(); toast('Deleted. Bye for now.'); }
      catch (x) { $('#derr', d).textContent = x.message; busy(b, false); }
    };
  };
}
function helpSheet() {
  const qa = [['How does Sofa Money price my stuff?', 'A room scan gives rough guesses from your photo. “Get exact price” checks what the same item really sold for online and shows you the sources. Prices are a guide, never a promise.'],
    ['Do you connect to my bank?', 'No. You add subscriptions yourself. We never see your bank and we never cancel anything for you.'],
    ['Do you keep my photos?', 'No. A photo is used for the scan and then dropped. We keep a fingerprint so the same photo can’t earn XP twice. Thumbnails stay on your device.'],
    ['How do I earn XP?', 'Checked sales give 1 XP for every €1 and count on the leaderboard. Missions and check-ins give a little bonus XP for your rank.'],
    ['What does selling cost?', 'Nothing. There are no sale fees and marking something sold is free. The AI parts (scans, and listings it writes and prices for you) come with Sofa Gold.'],
    ['How does posting to eBay work?', 'Connect your eBay account once. Then we upload your photos and post the listing for you. For Vinted and Facebook Marketplace we get everything ready: you save the photos, tap once to copy the text and open their sell page, then paste.'],
    ['What does Sofa Gold add?', `AI scans and AI listings (${S.cfg.limits?.goldMonth || 15} a month, shared), unlimited subscriptions, a 2-week reminder, double bonus XP and exclusive themes. You can try it free for a day with Google.`],
    ['Is this financial advice?', 'No. Sofa Money helps you see where your money is. You need to be 18 or over to use it.']];
  sheet(`${sheetHead('Help')}<div class="faq">${qa.map(([q, a]) => `<details><summary>${q}${ic('chevron-down')}</summary><p>${a}</p></details>`).join('')}</div>
  <h4 class="mt24">Still stuck?</h4><div class="stack s8 mt8"><a class="btn btn-secondary" href="mailto:mwmdbusiness@gmail.com">${ic('mail')}mwmdbusiness@gmail.com</a>
    <a class="btn btn-ghost" href="https://www.instagram.com/sofamoney.official/" target="_blank" rel="noopener">${ic('instagram')}@sofamoney.official</a></div>`, { wide: true });
}

// ---------- looks: themes and nickname styles ----------
function applyTheme(t = S.me?.style?.theme || store.get('sm_theme') || 'light', keep = true) {
  if (keep) store.set('sm_theme', t);
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = getComputedStyle(document.body).backgroundColor;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());
function styleSheet() {
  const c = S.cfg.styles?.colors || {}, f = S.cfg.styles?.fonts || {}, L = ':is([data-theme=light],[data-theme=gold])';
  let css = '';
  for (const [id, o] of Object.entries(c)) {
    if (o.d.length > 1) css += `.nc-${id}{background:linear-gradient(90deg,${o.d.join(',')},${o.d[0]});background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shimmer 3s linear infinite}${L} .nc-${id}{background-image:linear-gradient(90deg,${o.l.join(',')},${o.l[0]})}i.sw.nc-${id}{-webkit-background-clip:border-box;background-clip:border-box;animation:none}`;
    else css += `.nc-${id}{color:${o.d[0]}}${L} .nc-${id}{color:${o.l[0]}}i.sw.nc-${id}{background:${o.d[0]}}${L} i.sw.nc-${id}{background:${o.l[0]}}`;
  }
  for (const [id, o] of Object.entries(f)) if (o.css) css += `.nf-${id}{font-family:"${o.css.split(':')[0]}",Inter,sans-serif}`;
  const el = document.createElement('style'); el.textContent = css; document.head.appendChild(el);
}
const fontsLoaded = new Set();
function loadFonts(ids) {
  const f = S.cfg.styles?.fonts || {}, need = ids.filter(id => f[id]?.css && !fontsLoaded.has(id));
  if (!need.length) return;
  need.forEach(id => fontsLoaded.add(id));
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?' + need.map(id => 'family=' + encodeURIComponent(f[id].css).replace(/%20/g, '+').replace(/%3A/g, ':').replace(/%40/g, '@')).join('&') + '&display=swap';
  document.head.appendChild(l);
}
function nickHtml(nick, st) {
  if (!st) return `<span class="nick-t">${esc(nick)}</span>`;
  const color = st.color || st.c || 'default', font = st.font || st.f || 'default';   // profile uses color/font, leaderboard rows c/f
  if (font !== 'default') loadFonts([font]);
  return `<span class="nick-t nc-${esc(color)} nf-${esc(font)}">${esc(nick)}</span>`;
}

// ---------- router ----------
const TAB = { goals: 'me', level: 'me', board: 'me' };   // which bottom tab lights up for pages that are not tabs
function sideFoot() {
  const m = S.me; if (!m) return;
  $('#sidefoot').innerHTML = m.gold ? `<div class="card tight"><span class="gold-badge">Sofa Gold</span><p class="small muted mt8">${m.aiLeft} of ${m.aiMax} AI uses left ${m.goldTrial ? 'on your free day' : 'this month'}</p></div>`
    : `<div class="card tight stack s8"><span class="gold-badge" style="align-self:flex-start">Sofa Gold</span><p class="small">AI scans and AI listings, double bonus XP and every theme.</p><button class="btn btn-secondary sm" data-plan>See Gold</button></div>`;
}
function go(v) { if (location.hash !== '#' + v) location.hash = v; else route(); }
function rerender() { if (!S.me || !V[S.view] || S.view === 'welcome') return; const y = scrollY; app.classList.remove('enter'); V[S.view](); after(); sideFoot(); scrollTo(0, y); }
async function route() {
  clearInterval(S.timer); clearTimeout(S.scanTick);
  let v = location.hash.slice(1) || 'home';
  if (!S.token) v = 'welcome';
  else if (!S.me) {
    document.body.classList.add('authed');
    app.innerHTML = `<div class="stack s16" aria-busy="true"><div class="sk" style="height:48px;width:55%"></div><div class="sk" style="height:230px;border-radius:24px"></div><div class="grid g2f"><div class="sk" style="height:100px"></div><div class="sk" style="height:100px"></div></div><div class="sk" style="height:160px"></div></div>`;
    try { await api('me'); applyTheme(); }
    catch (x) { if (S.token) { app.innerHTML = `<div class="card empty mt24"><span class="tile-ic">${ic('wifi')}</span><h2>Can’t reach Sofa Money</h2><p>${esc(x.message)}</p><div class="row"><button class="btn btn-primary" onclick="route()">Try again</button></div></div>`; } return; }
  }
  if (v === 'welcome' && S.token) v = 'home';
  if (!V[v]) v = 'home';
  S.view = v;
  const authed = v !== 'welcome';
  document.body.classList.toggle('authed', authed); $('#tabs').hidden = !authed; $('#side').hidden = !authed;
  $$('#tabs a').forEach(a => { const on = a.dataset.tab === (TAB[v] || v); a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $$('#side nav a').forEach(a => { const on = a.dataset.tab === v; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (authed) sideFoot();
  window.scrollTo(0, 0);
  app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
  await V[v](); after();
  if (authed && S.me && !S.me.prefs.onboarded && !S.onb) onboarding();
}
window.addEventListener('hashchange', route);

(async () => {
  S.token = store.get('sm_token');
  applyTheme();
  try { S.cfg = await api('config'); } catch {}
  styleSheet();
  const q = new URLSearchParams(location.search), msg = { 'gold=thanks': 'Welcome to Sofa Gold!', 'ebay=connected': 'eBay connected. Go back to your listing.', 'ebay=failed': 'eBay didn’t connect. Try again.' };
  if (location.search) { const m = [...q].map(([k, v]) => msg[k + '=' + v]).find(Boolean), bad = q.get('ebay') === 'failed'; history.replaceState(null, '', location.pathname + location.hash); if (m) setTimeout(() => toast(m, bad ? 'err' : 'ok'), 600); }
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
