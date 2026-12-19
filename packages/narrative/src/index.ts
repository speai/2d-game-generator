// @games/narrative — shared branching-story graph engine (0.13.0).
// Zero DOM, zero dependencies: scripts are plain serializable data; a story state
// is a cursor + numeric flags so every run can be saved, replayed and unit-tested.

export interface NarrativeEffect {
  flag: string;
  /** Additive change; defaults to +1 when `set` is absent. */
  delta?: number;
  /** Absolute assignment; wins over `delta`. */
  set?: number;
}

export interface NarrativeCondition {
  flag: string;
  /** Minimum flag value (default 1). Ignored when `equals` is set. */
  atLeast?: number;
  /** Exact flag value. */
  equals?: number;
}

export interface NarrativeChoice {
  id: string;
  label: string;
  /** Target node id. */
  next: string;
  /** Optional spoiler-free nudge (e.g. "洞察 +1") shown when guides are on. */
  hint?: string;
  effects?: readonly NarrativeEffect[];
  requires?: readonly NarrativeCondition[];
}

export interface NarrativeLine {
  text: string;
  /** Speaker label (chat bubbles / dialogue). Omit for narration. */
  speaker?: string;
  /** Presentation hint only; kernels and UI may ignore it. */
  kind?: 'narration' | 'dialogue' | 'message' | 'system';
}

export interface NarrativeNode {
  id: string;
  chapter?: string;
  lines: readonly NarrativeLine[];
  choices?: readonly NarrativeChoice[];
  /** When present, entering this node ends the story with this ending id. */
  ending?: string;
}

export interface NarrativeEnding {
  id: string;
  title: string;
  /** Free-form rank label such as S / A / B. */
  rank: string;
  summary: string;
}

export interface NarrativeScript {
  id: string;
  title: string;
  start: string;
  nodes: Readonly<Record<string, NarrativeNode>>;
  endings: Readonly<Record<string, NarrativeEnding>>;
}

export interface NarrativeState {
  scriptId: string;
  nodeId: string;
  endingId: string | null;
  flags: Record<string, number>;
  /** Node ids in the order they were entered. */
  visited: string[];
  /** Choice ids in the order they were picked. */
  trail: string[];
  moves: number;
}

export type NarrativeEvent =
  | { type: 'choice'; choiceId: string }
  | { type: 'enter'; nodeId: string }
  | { type: 'ending'; endingId: string };

export interface NarrativeStep {
  state: NarrativeState;
  events: NarrativeEvent[];
}

/** Structural validation: dangling targets, unknown endings, dead-end nodes. */
export function validateNarrativeScript(script: NarrativeScript): string[] {
  const errors: string[] = [];
  if (!script.nodes[script.start]) errors.push(`start node missing: ${script.start}`);
  for (const [key, node] of Object.entries(script.nodes)) {
    if (node.id !== key) errors.push(`node key/id mismatch: ${key} != ${node.id}`);
    if (node.ending && !script.endings[node.ending]) errors.push(`node ${key} references unknown ending ${node.ending}`);
    const choices = node.choices ?? [];
    if (!node.ending && choices.length === 0) errors.push(`dead-end node ${key}: no choices and no ending`);
    if (node.ending && choices.length > 0) errors.push(`ending node ${key} must not also define choices`);
    const seen = new Set<string>();
    for (const choice of choices) {
      if (seen.has(choice.id)) errors.push(`node ${key} has duplicate choice id ${choice.id}`);
      seen.add(choice.id);
      if (!script.nodes[choice.next]) errors.push(`choice ${key}.${choice.id} targets missing node ${choice.next}`);
    }
  }
  return errors;
}

export function narrativeCurrentNode(script: NarrativeScript, state: NarrativeState): NarrativeNode {
  const node = script.nodes[state.nodeId];
  if (!node) throw new Error(`Narrative node not found: ${state.nodeId}`);
  return node;
}

export function narrativeEnding(script: NarrativeScript, state: NarrativeState): NarrativeEnding | null {
  return state.endingId ? script.endings[state.endingId] ?? null : null;
}

export function narrativeConditionMet(state: Pick<NarrativeState, 'flags'>, condition: NarrativeCondition): boolean {
  const value = state.flags[condition.flag] ?? 0;
  if (condition.equals !== undefined) return value === condition.equals;
  return value >= (condition.atLeast ?? 1);
}

export function narrativeChoiceAvailable(choice: NarrativeChoice, state: Pick<NarrativeState, 'flags'>): boolean {
  return (choice.requires ?? []).every((cond) => narrativeConditionMet(state, cond));
}

export function narrativeAvailableChoices(script: NarrativeScript, state: NarrativeState): NarrativeChoice[] {
  if (state.endingId) return [];
  const node = script.nodes[state.nodeId];
  if (!node) return [];
  return (node.choices ?? []).filter((choice) => narrativeChoiceAvailable(choice, state));
}

export function narrativeApplyEffects(state: NarrativeState, effects: readonly NarrativeEffect[] | undefined): NarrativeState {
  if (!effects || effects.length === 0) return state;
  const flags: Record<string, number> = { ...state.flags };
  for (const effect of effects) {
    if (effect.set !== undefined) flags[effect.flag] = effect.set;
    else flags[effect.flag] = (flags[effect.flag] ?? 0) + (effect.delta ?? 1);
  }
  return { ...state, flags };
}

export function createNarrativeState(script: NarrativeScript): NarrativeState {
  const start = script.nodes[script.start];
  if (!start) throw new Error(`Narrative start node missing: ${script.start}`);
  return {
    scriptId: script.id,
    nodeId: start.id,
    endingId: start.ending ?? null,
    flags: {},
    visited: [start.id],
    trail: [],
    moves: 0,
  };
}

/**
 * Pick an available choice. Unknown, locked, duplicate or post-ending picks are
 * ignored and return the same state with no events.
 */
export function narrativeChoose(script: NarrativeScript, state: NarrativeState, choiceId: string): NarrativeStep {
  if (state.endingId) return { state, events: [] };
  if (state.scriptId !== script.id) return { state, events: [] };
  const node = script.nodes[state.nodeId];
  if (!node) return { state, events: [] };
  const choice = (node.choices ?? []).find((c) => c.id === choiceId);
  if (!choice || !narrativeChoiceAvailable(choice, state)) return { state, events: [] };
  const nextNode = script.nodes[choice.next];
  if (!nextNode) return { state, events: [] };
  const withEffects = narrativeApplyEffects(state, choice.effects);
  const endingId = nextNode.ending ?? null;
  const nextState: NarrativeState = {
    ...withEffects,
    nodeId: nextNode.id,
    endingId,
    visited: [...state.visited, nextNode.id],
    trail: [...state.trail, choice.id],
    moves: state.moves + 1,
  };
  const events: NarrativeEvent[] = [{ type: 'choice', choiceId: choice.id }, { type: 'enter', nodeId: nextNode.id }];
  if (endingId) events.push({ type: 'ending', endingId });
  return { state: nextState, events };
}