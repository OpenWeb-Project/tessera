import { A, useT, type State } from "../store";
import { planningData } from "./data";
import { workspacePeople } from "../seed";
const cache = new WeakMap<State, ReturnType<typeof projectState>>();
function projectState(state: State) {
  const ws = state.workspaces[state.workspaceId];
  if (!ws) throw new Error("Workspace unavailable.");
  return {
    ...planningData(ws),
    users: workspacePeople(state.workspaceId),
    ...A,
    activeWorkspaceId: state.workspaceId,
    workspaces: Object.values(state.workspaces),
    automation: ws.automation ?? null,
    recurring: ws.recurring ?? null,
    pages: ws.pages.map((page) => ({ ...page, content: page.body })),
    spaces: ws.spaces,
  };
}
function projected(state: State) {
  const current = cache.get(state);
  if (current) return current;
  const next = projectState(state);
  cache.set(state, next);
  return next;
}
export const useStore = Object.assign(
  function useStore<T>(selector: (state: ReturnType<typeof projectState>) => T) {
    return useT((state) => selector(projected(state)));
  },
  {
    getState: () => projected(useT.getState()),
  },
);
