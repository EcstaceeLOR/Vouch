import { getAddress, isAddress, type Address } from 'viem';
import { parseUsdc, plain } from './format.ts';

/** `about` is the public home page. `home` is the first screen of the app. */
export type Route =
  | { page: 'home' | 'people' | 'activity' | 'wallet' | 'request' | 'about' }
  | { page: 'person'; address: Address }
  | { page: 'pay'; to?: Address; amount?: bigint; note?: string; name?: string }
  | { page: 'vouch'; to?: Address; name?: string };

const SIMPLE = ['home', 'people', 'activity', 'wallet', 'request'] as const;
const short = (text: string | null, max: number) => text?.trim().slice(0, max) || undefined;

/** Anyone can write a link, so everything in one is checked and shortened before it is shown. */
export function parseRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#?\/?/, '').split('?');
  const [page = '', who = ''] = path.split('/');
  const q = new URLSearchParams(query);
  const to = isAddress(who) ? getAddress(who) : undefined;
  const name = short(q.get('name'), 40);
  if (page === 'pay') {
    return { page, to, amount: parseUsdc(q.get('amount') ?? '') || undefined, note: short(q.get('for'), 80), name };
  }
  if (page === 'vouch') return { page, to, name };
  if (page === 'people' && to) return { page: 'person', address: to };
  return { page: SIMPLE.find((p) => p === page) ?? 'about' };
}

/** Details follow the #, which browsers never send to the website's server. */
export function linkTo(route: Route): string {
  if (route.page === 'about') return '#/';
  if (route.page === 'person') return `#/people/${route.address}`;
  if (route.page !== 'pay' && route.page !== 'vouch') return `#/${route.page}`;
  const q = new URLSearchParams();
  if (route.page === 'pay' && route.amount) q.set('amount', plain(route.amount));
  if (route.page === 'pay' && route.note) q.set('for', route.note);
  if (route.name) q.set('name', route.name);
  return `#/${route.page}${route.to ? `/${route.to}` : ''}${q.size ? `?${q}` : ''}`;
}

export const go = (route: Route) => { window.location.hash = linkTo(route); };

/** A complete web address, to send to someone else. */
export const shareable = (route: Route) => `${window.location.origin}${window.location.pathname}${linkTo(route)}`;
