import { LIST_LIMIT, type Link, type Ruling, type Totals } from "./types";

/** One contract view call. Every TeamLink view the app uses returns a JSON string. */
export type ReadFn = (functionName: string, args: unknown[]) => Promise<string>;

export interface LinksView {
  total: number;
  links: Link[];
  totals: Totals;
}
export interface LinkView {
  link: Link | null;
  total: number;
  rulings: Ruling[];
}

/** The app's two reads, shared by the server route and the browser. Lists come in slices of at most 25. */
export async function readLinks(read: ReadFn, start: number): Promise<LinksView> {
  const list = JSON.parse(await read("list_links", [start, LIST_LIMIT]));
  return { ...list, totals: JSON.parse(await read("totals", [])) };
}

export async function readLink(read: ReadFn, token: string, start: number): Promise<LinkView> {
  const link: Link | null = JSON.parse(await read("get_link", [token.toLowerCase()]));
  if (!link || !link.n_rulings) return { link, total: 0, rulings: [] };
  return { link, ...JSON.parse(await read("list_rulings", [token.toLowerCase(), start, LIST_LIMIT])) };
}
