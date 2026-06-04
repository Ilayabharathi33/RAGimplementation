/**
 * Main.js — Client application entry point.
 */
import * as router from './router.js';
import * as store from './store.js';
import * as api from './api.js';
import { icons } from './utils/icons.js';

import { renderDashboard } from './ui/dashboard.js';
import { renderDocuments } from './ui/documents.js';
import { renderChat } from './ui/chat.js';
import { renderSettings } from './ui/settings.js';

async function bootstrap() {
  console.log('[RAGbot] Initializing client application...');

  // 1. Inject navigation icons into the DOM
  injectNavIcons();

  // 2. Fetch initial system status to warm cache and store
  try {
    const [docs, config] = await Promise.all([
      api.getDocuments(),
      api.getConfig()
    ]);
    
    store.setState({
      documents: docs,
      config: config
    });
    
    setConnectionStatus(true);
  } catch (error) {
    console.warn('[RAGbot] Warning: Backend server offline or configuration missing on startup.');
    setConnectionStatus(false);
  }

  // 3. Register route routes
  router.addRoute('/', () => {
    renderDashboard();
  });
  
  router.addRoute('/documents', () => {
    renderDocuments();
  });
  
  router.addRoute('/chat', () => {
    renderChat();
  });
  
  router.addRoute('/settings', () => {
    renderSettings();
  });

  // 4. Initialize router
  router.init();
  
  console.log('[RAGbot] Ready ✓');
}

function injectNavIcons() {
  const dash = document.getElementById('icon-dash');
  const docs = document.getElementById('icon-docs');
  const chat = document.getElementById('icon-chat');
  const settings = document.getElementById('icon-settings');

  if (dash) dash.innerHTML = icons.dashboard;
  if (docs) docs.innerHTML = icons.document;
  if (chat) chat.innerHTML = icons.chat;
  if (settings) settings.innerHTML = icons.settings;
}

function setConnectionStatus(online) {
  const badge = document.getElementById('backend-status');
  if (!badge) return;
  
  const text = badge.querySelector('.status-text');
  
  if (online) {
    badge.classList.remove('offline');
    if (text) text.textContent = 'Connected';
  } else {
    badge.classList.add('offline');
    if (text) text.textContent = 'Offline';
  }
}

// Bootstrap on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
