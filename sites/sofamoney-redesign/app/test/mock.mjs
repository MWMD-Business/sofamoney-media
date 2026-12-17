// Fake Claude for tests and local runs: no network, no API key. Looks like a real reply with web search results.
// Room scans, photo plans and listings are told apart by their system prompt.
const ROOM_ITEMS = [
  { name: 'Grey fabric 3-seat sofa', cat: 'Furniture', low: 120, typical: 180, high: 260, confidence: 'medium', x: 0.42, y: 0.66 },
  { name: 'Flat-screen TV, about 50 inch', cat: 'Electronics', low: 140, typical: 200, high: 260, confidence: 'medium', x: 0.5, y: 0.3 },
  { name: 'Games console with controller', cat: 'Gaming', low: 110, typical: 140, high: 170, confidence: 'high', x: 0.62, y: 0.5 },
  { name: 'Brass floor lamp', cat: 'Home & decor', low: 25, typical: 40, high: 60, confidence: 'low', x: 0.12, y: 0.4 },
  { name: 'Acoustic guitar', cat: 'Music', low: 60, typical: 90, high: 130, confidence: 'medium', x: 0.86, y: 0.52 },
  { name: 'Ceramic vase', cat: 'Home & decor', low: 0, typical: 3, high: 2, confidence: 'low', x: 0.3, y: 0.2 },   // sorted to 0-2-3: kept, but not worth much
  { name: 'x', cat: 'Other', low: 5, typical: 6, high: 7, x: 0.5, y: 0.5 },   // name too short: dropped
];
// MOCK_KIND=demo on the test server: answers that match public/sample-room.jpg, for screen recordings
const DEMO_ITEMS = [
  { name: 'Electric guitar', cat: 'Music', low: 220, typical: 320, high: 420, confidence: 'medium', x: 0.687, y: 0.555 },
  { name: 'Camera drone', cat: 'Electronics', low: 170, typical: 240, high: 300, confidence: 'low', x: 0.634, y: 0.185 },
  { name: 'Vinyl record collection', cat: 'Books & media', low: 140, typical: 210, high: 300, confidence: 'low', x: 0.324, y: 0.765 },
  { name: 'Games console with controller', cat: 'Gaming', low: 130, typical: 180, high: 220, confidence: 'medium', x: 0.489, y: 0.659 },
  { name: 'Film camera', cat: 'Electronics', low: 90, typical: 160, high: 220, confidence: 'low', x: 0.576, y: 0.165 },
  { name: 'Over-ear headphones', cat: 'Electronics', low: 80, typical: 130, high: 170, confidence: 'medium', x: 0.573, y: 0.492 },
];
const text = o => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(o) }] });
export const fakeReply = (kind = 'ok', params = {}) => {
  if (params.system?.startsWith('You spot')) return kind === 'empty' ? text({ items: [] }) : kind === 'refusal' ? { stop_reason: 'refusal', content: [] } : text({ items: kind === 'demo' ? DEMO_ITEMS : ROOM_ITEMS });
  if (params.system?.startsWith('You coach')) return kind === 'refusal' ? { stop_reason: 'refusal', content: [] } : text({ shots: [{ title: 'Front, straight on', tip: 'Daylight from a window, plain background.' },
    { title: 'Model label', tip: 'Get close so the model number is sharp.' }, { title: 'Any marks', tip: 'Show wear honestly. Buyers trust it.' }, { title: '' }] });
  if (params.system?.startsWith('You turn')) {
    const item = /Item: (.*)/.exec(params.messages?.[0]?.content?.at(-1)?.text || '')?.[1] || 'Item';
    return text({ title: `${item}, good condition`, description: `${item} in good working order, with light signs of use. Comes from a smoke-free home.`, condition: 'good',
      details: { Brand: 'Sony', Colour: 'Black', '': 'x' }, prices: { quick: 90, fair: 120, top: 140 } });
  }
  return scanReply(kind);
};
const scanReply = kind => ({
  stop_reason: 'end_turn',
  content: [
    { type: 'server_tool_use', id: 'srv_1', name: 'web_search', input: { query: 'Sony PS4 Slim 500GB sold price' } },
    { type: 'web_search_tool_result', tool_use_id: 'srv_1', content: [
      { type: 'web_search_result', url: 'https://www.ebay.ie/sch/i.html?_nkw=ps4+slim+500gb&LH_Sold=1', title: 'PS4 Slim 500GB: sold listings | eBay' },
      { type: 'web_search_result', url: 'https://uk.webuy.com/product-detail?id=711719866107', title: 'PlayStation 4 Slim 500GB, B grade | CeX' },
    ] },
    { type: 'text', text: JSON.stringify(kind === 'ok' ? {
      status: 'ok', question: '', item: { type: 'Games console', maker: 'Sony', model: 'PlayStation 4 Slim 500GB', era: '2016–2020', condition: 'Light scratches on top, controller included' },
      price: { low: 110, typical: 140, high: 170 }, confidence: 'high', why: 'Recent sold listings for the same model with one controller sit between €110 and €170, most near €140.',
      sources: [{ title: 'PS4 Slim 500GB: sold listings | eBay', url: 'https://www.ebay.ie/sch/i.html?_nkw=ps4+slim+500gb&LH_Sold=1' }, { title: 'PlayStation 4 Slim 500GB, B grade | CeX', url: 'https://uk.webuy.com/product-detail?id=711719866107' }, { title: 'made up', url: 'https://fake.example/never-searched' }],
      listing: { title: 'Sony PS4 Slim 500GB + controller, fully working', description: 'Sony PlayStation 4 Slim with 500GB storage and one controller. Works perfectly, light scratches on the top. Comes with power and HDMI cables.', price: 140 },
    } : kind === 'nosource' ? { status: 'ok', item: { type: 'Lamp' }, price: { low: 10, typical: 20, high: 30 }, confidence: 'high', sources: [{ title: 'x', url: 'https://invented.example/' }], listing: {} }
      : { status: 'unsure', question: 'The photo is too dark to see the brand. Can you take one in better light, or add the model?' }) },
  ],
});
