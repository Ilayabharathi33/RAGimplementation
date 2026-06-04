/**
 * Store.js — Central event-driven state store for RAGbot.
 */

const listeners = new Map();

// Application State
const state = {
  documents: [],
  chatHistory: [],
  config: {
    gemini_key_set: false,
    openai_key_set: false,
    embedding_provider: "local",
    embedding_model: "",
    llm_provider: "gemini",
    llm_model: "",
    chunk_size: 500,
    chunk_overlap: 50,
    top_k: 5
  },
  currentRoute: '/',
  isQuerying: false,
  isUploading: false
};

/**
 * Get a snapshot of the current state.
 */
export function getState() {
  return { ...state };
}

/**
 * Merge updates into the state and emit events.
 */
export function setState(partial) {
  const prev = { ...state };
  Object.assign(state, partial);

  // Auto-emit domain events based on state changes
  if (partial.documents !== undefined) {
    emit('documentsChange', state.documents);
  }
  
  if (partial.chatHistory !== undefined) {
    emit('chatHistoryChange', state.chatHistory);
  }
  
  if (partial.config !== undefined) {
    emit('configChange', state.config);
  }
  
  if (partial.currentRoute !== undefined && partial.currentRoute !== prev.currentRoute) {
    emit('routeChange', state.currentRoute);
  }
  
  if (partial.isQuerying !== undefined && partial.isQuerying !== prev.isQuerying) {
    emit('queryStateChange', state.isQuerying);
  }
  
  if (partial.isUploading !== undefined && partial.isUploading !== prev.isUploading) {
    emit('uploadStateChange', state.isUploading);
  }
}

/**
 * Subscribe to store changes.
 */
export function on(event, callback) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(callback);
}

/**
 * Unsubscribe from store changes.
 */
export function off(event, callback) {
  listeners.get(event)?.delete(callback);
}

/**
 * Emit event to subscribers.
 */
export function emit(event, data) {
  listeners.get(event)?.forEach((fn) => {
    try {
      fn(data);
    } catch (e) {
      console.error(`[store] Error in "${event}" listener:`, e);
    }
  });
}

export default { getState, setState, on, off, emit };
