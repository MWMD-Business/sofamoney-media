// Fake Claude for tests and local runs: no network, no API key. Looks like a real reply with web search results.
export const fakeReply = (kind = 'ok') => ({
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
