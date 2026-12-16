import type { DesignData } from './designProject';

const historyLimit = 50;

type History = {
  past: DesignData[];
  present: DesignData;
  future: DesignData[];
  gesture?: symbol;
};

type Action =
  | { type: 'edit'; update: (scene: DesignData) => DesignData; gesture?: symbol }
  | { type: 'reset'; scene: DesignData }
  | { type: 'undo' }
  | { type: 'redo' };

export function createDesignHistory({ items, pipes, routes }: DesignData): History {
  return { past: [], present: { items, pipes, routes }, future: [] };
}

export function designHistoryReducer(history: History, action: Action): History {
  switch (action.type) {
    case 'reset':
      return createDesignHistory(action.scene);
    case 'edit': {
      const present = action.update(history.present);
      if (present === history.present) return history;
      const sameGesture = action.gesture !== undefined && action.gesture === history.gesture;
      return {
        past: sameGesture ? history.past : [...history.past.slice(1 - historyLimit), history.present],
        present,
        future: [],
        gesture: action.gesture,
      };
    }
    case 'undo': {
      const previous = history.past.at(-1);
      if (!previous) return history;
      return { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future] };
    }
    case 'redo': {
      const [present, ...future] = history.future;
      if (!present) return history;
      return { past: [...history.past, history.present], present, future };
    }
  }
}
