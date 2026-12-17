// Stripe webhook: turns Sofa Gold on or off. Needs STRIPE_WEBHOOK_SECRET; does nothing until Stripe is connected.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { store } from '../../lib/store.mjs';
import { getUser, saveUser, json, stripe } from './api.mjs';
import { feePaid } from '../../lib/money.mjs';

export function verifyStripe(raw, header, secret, now = Date.now()) {
  const parts = Object.fromEntries(String(header || '').split(',').map(p => p.split('=')).filter(p => p.length === 2 && p[0] !== 'v1'));
  const sigs = String(header || '').split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  const t = Number(parts.t);
  if (!t || Math.abs(now / 1000 - t) > 300) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex'));
  return sigs.some(s => s.length === want.length && timingSafeEqual(Buffer.from(s), want));
}

export default async req => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return json({ error: 'not set up' }, 503);
  const raw = await req.text();
  if (!verifyStripe(raw, req.headers.get('stripe-signature'), secret)) return json({ error: 'bad signature' }, 400);
  const ev = JSON.parse(raw), o = ev.data?.object || {}, idx = await store('users');
  if (ev.type === 'checkout.session.completed' && o.client_reference_id && o.subscription) {
    const u = await getUser(o.client_reference_id);
    if (u) {
      u.gold = { until: Date.now() + 35 * 864e5, sub: o.subscription, customer: o.customer }; u.everGold = true;   // cosmetics stay unlocked for good
      await idx.set('s/' + o.subscription, u.id); await saveUser(u);
    }
  }
  // sale fees paid: count them off and keep the card for the next fees (once per session, Stripe can send an event twice)
  if (ev.type === 'checkout.session.completed' && o.metadata?.kind === 'fees' && o.payment_status === 'paid') {
    const u = await getUser(o.metadata.uid);
    if (u && !(u.fees?.sessions || []).includes(o.id)) {
      const pi = o.payment_intent ? await stripe('payment_intents/' + o.payment_intent) : null;
      feePaid(u, o.amount_total || 0);
      u.fees.sessions = [o.id, ...(u.fees.sessions || [])].slice(0, 20); u.fees.customer = o.customer || u.fees.customer; u.fees.pm = pi?.payment_method || u.fees.pm;
      await saveUser(u);
    }
  }
  if (ev.type.startsWith('customer.subscription.')) {
    const uid = (await idx.get('s/' + o.id)) || o.metadata?.uid, u = await getUser(uid);
    if (u) {
      const end = (o.current_period_end || o.items?.data?.[0]?.current_period_end || 0) * 1000;
      const live = ev.type !== 'customer.subscription.deleted' && ['active', 'trialing', 'past_due'].includes(o.status);
      u.gold = { until: live ? end + 864e5 : Date.now(), sub: o.id, customer: o.customer }; if (live) u.everGold = true;
      await idx.set('s/' + o.id, u.id); await saveUser(u);
    }
  }
  return json({ received: true });
};

export const config = { path: '/api/stripe-webhook' };
