import type { SearchKind } from "@agenteschat/adapters";
import type { DocumentBuilder } from "./search";

/**
 * Where document builders are kept. A leaf module: the engine's modules import each other in a cycle, and a module in
 * it (issues, files, wiki) registers its builder while `search.ts` has not run yet, so the map can't live there.
 */
export const builders = new Map<SearchKind, DocumentBuilder>();

/** Registers how a kind of source becomes a search document (messages, context items, issues, files). */
export function registerDocumentBuilder(kind: SearchKind, builder: DocumentBuilder) {
  builders.set(kind, builder);
}
