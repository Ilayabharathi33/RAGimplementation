/**
 * Chat.js — Grounded Conversation Assistant interface.
 */
import { icons } from '../utils/icons.js';
import { truncateText } from '../utils/helpers.js';
import { showToast, showModal } from './components.js';
import * as store from '../store.js';
import * as api from '../api.js';

export async function renderChat() {
  const main = document.getElementById('main-content');
  if (!main) return;

  main.innerHTML = `
    <div class="chat-container">
      <header style="margin-bottom: 20px; display: flex; align-items: center; justify-content: space-between;">
        <div>
          <h1>Chat Assistant</h1>
          <p class="subtitle" style="margin-bottom: 0;">Ask questions grounded strictly in your uploaded document catalog.</p>
        </div>
        <button class="btn btn-secondary" id="btn-clear-chat" style="padding: 8px 12px; font-size: 0.8rem; display: flex; align-items: center; gap: 6px;">
          ${icons.trash} Clear Thread
        </button>
      </header>

      <!-- Chat History -->
      <div class="glass-card chat-messages" id="chat-thread">
        <!-- Message Bubbles will render here -->
      </div>

      <!-- Input Area -->
      <form class="chat-input-area" id="chat-form">
        <div class="chat-input-wrapper">
          <textarea id="chat-input" class="chat-input" placeholder="Type your query here... (Press Enter to send)" rows="1" autocomplete="off"></textarea>
        </div>
        <button type="submit" class="btn btn-primary" id="btn-send-chat" style="height: 56px; padding: 0 24px; border-radius: var(--radius-lg);">
          Send
        </button>
      </form>
    </div>
  `;

  // Render Current Messages
  renderMessages();
  
  // Bind Form Events
  initChatForm();
}

function renderMessages() {
  const thread = document.getElementById('chat-thread');
  if (!thread) return;

  const history = store.getState().chatHistory;
  const isQuerying = store.getState().isQuerying;

  if (history.length === 0) {
    thread.innerHTML = `
      <div class="empty-state" style="margin: auto;">
        <div class="empty-icon">💬</div>
        <div class="empty-title">Start a Conversation</div>
        <p class="empty-desc" style="max-width: 320px;">
          Ask any question about your indexed files. Answers are verified and cited from your sources.
        </p>
      </div>
    `;
    return;
  }

  let html = '';
  history.forEach((msg, idx) => {
    const isUser = msg.role === 'user';
    const timeStr = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    html += `
      <div class="message message-${isUser ? 'user' : 'bot'}">
        <div class="message-bubble">
          ${formatMessageText(msg.text)}
          
          ${!isUser && msg.chunks && msg.chunks.length > 0 ? `
            <div class="citations-container">
              <div class="citation-header" data-idx="${idx}">
                📖 Grounded Sources (${msg.chunks.length})
              </div>
              <div class="citation-list" id="citations-list-${idx}">
                ${msg.chunks.map((chunk, cIdx) => {
                  const label = `${chunk.metadata.file_name}, ${chunk.metadata.location_label}`;
                  return `
                    <span class="citation-pill" data-msg-idx="${idx}" data-chunk-idx="${cIdx}" title="Inspect Match Score: ${(chunk.score * 100).toFixed(1)}%">
                      📄 ${truncateText(label, 30)}
                    </span>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
        <div class="message-meta">
          <span>${isUser ? 'You' : 'Assistant'}</span>
          <span>•</span>
          <span>${timeStr}</span>
        </div>
      </div>
    `;
  });

  // Render Typing Indicator if Querying
  if (isQuerying) {
    html += `
      <div class="message message-bot" id="typing-indicator">
        <div class="message-bubble" style="padding: 10px 16px;">
          <div class="typing-indicator">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
          </div>
        </div>
        <div class="message-meta">
          <span>Assistant is retrieving & generating...</span>
        </div>
      </div>
    `;
  }

  thread.innerHTML = html;
  
  // Bind Citation Click Events
  bindCitationClicks();
  
  // Scroll to bottom
  thread.scrollTop = thread.scrollHeight;
}

function formatMessageText(text) {
  // Simple paragraph & line break formatter
  let formatted = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br>");
    
  // Highlight bracket citations in text, e.g. [document.pdf, Page 1]
  formatted = formatted.replace(/\[([^\]]+)\]/g, '<span class="inline-citation" style="background-color: var(--olive-pale); color: var(--olive-dark); font-weight:600; padding: 2px 6px; border-radius: 4px; font-size: 0.8rem; border: 1px solid var(--olive-light);">$1</span>');
  
  return formatted;
}

function bindCitationClicks() {
  const pills = document.querySelectorAll('.citation-pill');
  pills.forEach(pill => {
    pill.onclick = () => {
      const msgIdx = parseInt(pill.dataset.msgIdx);
      const chunkIdx = parseInt(pill.dataset.chunkIdx);
      
      const history = store.getState().chatHistory;
      const chunk = history[msgIdx]?.chunks[chunkIdx];
      
      if (!chunk) return;
      
      const meta = chunk.metadata;
      const modalTitle = `Source Details: ${meta.file_name}`;
      const modalBody = `
        <div style="font-family: var(--font-body); font-size: 0.95rem;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; font-size: 0.85rem; color: var(--text-secondary);">
            <div><b>Location:</b> ${meta.location_label}</div>
            <div><b>Relevance Score:</b> ${(chunk.score * 100).toFixed(2)}% Match</div>
          </div>
          <h4 style="font-size: 0.9rem; margin-bottom: 8px;">Retrieved Text Segment:</h4>
          <div class="source-inspector-snippet">${chunk.text}</div>
          <div style="font-size: 0.8rem; color: var(--text-muted);">
            This text chunk was retrieved using vector similarity and utilized to ground the response.
          </div>
        </div>
      `;
      
      showModal(modalTitle, modalBody);
    };
  });
}

function initChatForm() {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const clearBtn = document.getElementById('btn-clear-chat');
  
  if (!form || !input) return;

  // Clear Chat Thread
  if (clearBtn) {
    clearBtn.onclick = () => {
      if (confirm('Clear entire conversation thread?')) {
        store.setState({ chatHistory: [] });
        renderMessages();
      }
    };
  }

  // Adjust height on input change
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = (input.scrollHeight) + 'px';
  });

  // Enter Key Submit (preventing newlines unless Shift is held)
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.dispatchEvent(new Event('submit'));
    }
  });

  form.onsubmit = async (e) => {
    e.preventDefault();
    
    const text = input.value.trim();
    if (!text || store.getState().isQuerying) return;
    
    // Add user message to state
    const userMsg = {
      role: 'user',
      text: text,
      timestamp: Date.now()
    };
    
    const history = [...store.getState().chatHistory, userMsg];
    store.setState({ 
      chatHistory: history,
      isQuerying: true
    });
    
    input.value = '';
    input.style.height = '56px';
    renderMessages();
    
    try {
      // Call backend query endpoint
      const res = await api.queryAssistant(text);
      
      // Add assistant response to state
      const botMsg = {
        role: 'assistant',
        text: res.answer,
        chunks: res.chunks,
        timestamp: Date.now()
      };
      
      store.setState({
        chatHistory: [...store.getState().chatHistory, botMsg],
        isQuerying: false
      });
      
    } catch (err) {
      showToast('Retrieval Failed', 'error', err.message);
      
      const errMsg = {
        role: 'assistant',
        text: `Error processing query: ${err.message}`,
        chunks: [],
        timestamp: Date.now()
      };
      
      store.setState({
        chatHistory: [...store.getState().chatHistory, errMsg],
        isQuerying: false
      });
    }
    
    renderMessages();
  };
}
