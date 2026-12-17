# Real tests (cost a little money, need keys)

## 1. AI accuracy (real Anthropic key)
1. Add `SOFA_TEST_ANTHROPIC_KEY` as an environment variable in this cloud environment's settings, then start a new session.
2. Get photos: download the COCO shard and run `python test/ai-photos.py coco.parquet /tmp/photos` (see the top of that file).
3. `node test/ai-check.mjs /tmp/photos /tmp/ai-out` (about 2-6 cents a photo; results in /tmp/ai-out/results.json).
4. For each item, compare the AI range with real eBay **sold** prices (web search), and note wrong names.
5. Remove the key from the environment settings afterwards.

## 2. eBay posting (sandbox only)
1. eBay developer account -> Sandbox keys, a sandbox test seller, and that seller's business policies (postage, payment, returns).
2. Save the sandbox user token as a network secret for `api.sandbox.ebay.com` and `apim.sandbox.ebay.com`.
3. `EBAY_ENV=sandbox node test/ebay-check.mjs` posts one test listing and prints its link, or the exact eBay error.
