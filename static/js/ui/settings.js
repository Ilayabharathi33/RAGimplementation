/**
 * Settings.js — Application configuration and API key setup.
 */
import { showToast } from './components.js';
import * as store from '../store.js';
import * as api from '../api.js';

export async function renderSettings() {
  const main = document.getElementById('main-content');
  if (!main) return;

  main.innerHTML = `
    <div class="settings-page" style="max-width: 800px;">
      <header style="margin-bottom: 32px;">
        <h1>Settings</h1>
        <p class="subtitle">Configure AI model providers, API credentials, and chunking parameters.</p>
      </header>

      <form id="settings-form">
        <!-- Card 1: API Keys -->
        <div class="glass-card" style="margin-bottom: 24px;">
          <h3 style="margin-bottom: 16px;">🔑 API Credentials</h3>
          
          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label for="gemini-key" class="form-label" style="margin-bottom: 0;">Gemini API Key</label>
              <span id="gemini-status" class="badge" style="font-size: 0.7rem; font-weight:600;">Checking...</span>
            </div>
            <input type="password" id="gemini-key" class="form-input" placeholder="Enter Gemini API Key" autocomplete="off" />
            <div class="form-hint">Used for Gemini text generation and models/text-embedding-004.</div>
          </div>

          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label for="openai-key" class="form-label" style="margin-bottom: 0;">OpenAI API Key</label>
              <span id="openai-status" class="badge" style="font-size: 0.7rem; font-weight:600;">Checking...</span>
            </div>
            <input type="password" id="openai-key" class="form-input" placeholder="Enter OpenAI API Key" autocomplete="off" />
            <div class="form-hint">Used for OpenAI GPT-4o-mini generation and text-embedding-3-small.</div>
          </div>
        </div>

        <!-- Card 2: RAG Pipeline Configuration -->
        <div class="glass-card" style="margin-bottom: 24px;">
          <h3 style="margin-bottom: 16px;">⚙️ Pipeline Settings</h3>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
            <div class="form-group">
              <label for="llm-provider" class="form-label">LLM Provider</label>
              <select id="llm-provider" class="form-input">
                <option value="gemini">Gemini API</option>
                <option value="openai">OpenAI API</option>
              </select>
            </div>

            <div class="form-group">
              <label for="llm-model" class="form-label">LLM Generation Model</label>
              <input type="text" id="llm-model" class="form-input" placeholder="e.g. gemini-1.5-flash" />
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 10px;">
            <div class="form-group">
              <label for="embedding-provider" class="form-label">Embedding Provider</label>
              <select id="embedding-provider" class="form-input">
                <option value="local">Local (Sentence-Transformers)</option>
                <option value="gemini">Gemini API</option>
                <option value="openai">OpenAI API</option>
              </select>
            </div>

            <div class="form-group">
              <label for="top-k" class="form-label">Top-K Retrieval count</label>
              <input type="number" id="top-k" class="form-input" min="1" max="25" />
              <div class="form-hint">Number of context segments to retrieve.</div>
            </div>
          </div>
        </div>

        <!-- Card 3: Index/Chunk Config -->
        <div class="glass-card" style="margin-bottom: 32px;">
          <h3 style="margin-bottom: 16px;">📝 Chunking Parameters</h3>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
            <div class="form-group">
              <label for="chunk-size" class="form-label">Chunk Size (approx. tokens)</label>
              <input type="number" id="chunk-size" class="form-input" min="50" max="2000" step="50" />
              <div class="form-hint">Target token segment size per index chunk.</div>
            </div>

            <div class="form-group">
              <label for="chunk-overlap" class="form-label">Chunk Overlap (approx. tokens)</label>
              <input type="number" id="chunk-overlap" class="form-input" min="0" max="500" step="10" />
              <div class="form-hint">Sliding window overlap between text chunks.</div>
            </div>
          </div>
          <div class="form-hint" style="color: var(--error); font-weight: 500; margin-top: 8px;">
            ⚠️ Note: Modifying chunking settings will not retroactively re-index existing files. Re-upload documents to apply new segmentation rules.
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end;">
          <button type="submit" class="btn btn-primary" id="btn-save-settings" style="padding: 14px 30px;">
            Save Configurations
          </button>
        </div>
      </form>
    </div>
  `;

  // Pre-load current configuration
  await loadConfig();
  
  // Bind form submissions
  initSettingsForm();
}

async function loadConfig() {
  const geminiStatus = document.getElementById('gemini-status');
  const openaiStatus = document.getElementById('openai-status');
  const geminiKey = document.getElementById('gemini-key');
  const openaiKey = document.getElementById('openai-key');
  const llmProvider = document.getElementById('llm-provider');
  const llmModel = document.getElementById('llm-model');
  const embeddingProvider = document.getElementById('embedding-provider');
  const topK = document.getElementById('top-k');
  const chunkSize = document.getElementById('chunk-size');
  const chunkOverlap = document.getElementById('chunk-overlap');

  if (!geminiStatus || !openaiStatus) return;

  try {
    const config = await api.getConfig();
    store.setState({ config: config });

    // Populate values
    if (llmProvider) llmProvider.value = config.llm_provider;
    if (llmModel) llmModel.value = config.llm_model;
    if (embeddingProvider) embeddingProvider.value = config.embedding_provider;
    if (topK) topK.value = config.top_k;
    if (chunkSize) chunkSize.value = config.chunk_size;
    if (chunkOverlap) chunkOverlap.value = config.chunk_overlap;

    // Render Status Badges
    if (config.gemini_key_set) {
      geminiStatus.textContent = 'Active';
      geminiStatus.className = 'badge badge-xlsx'; // Green badge
      if (geminiKey) geminiKey.placeholder = '••••••••••••••••••••••••';
    } else {
      geminiStatus.textContent = 'Not Configured';
      geminiStatus.className = 'badge badge-pdf'; // Red badge
    }

    if (config.openai_key_set) {
      openaiStatus.textContent = 'Active';
      openaiStatus.className = 'badge badge-xlsx'; // Green badge
      if (openaiKey) openaiKey.placeholder = '••••••••••••••••••••••••';
    } else {
      openaiStatus.textContent = 'Not Configured';
      openaiStatus.className = 'badge badge-pdf'; // Red badge
    }

  } catch (err) {
    showToast('Failed to load settings', 'error', err.message);
  }
}

function initSettingsForm() {
  const form = document.getElementById('settings-form');
  const geminiKey = document.getElementById('gemini-key');
  const openaiKey = document.getElementById('openai-key');
  const llmProvider = document.getElementById('llm-provider');
  const llmModel = document.getElementById('llm-model');
  const embeddingProvider = document.getElementById('embedding-provider');
  const topK = document.getElementById('top-k');
  const chunkSize = document.getElementById('chunk-size');
  const chunkOverlap = document.getElementById('chunk-overlap');
  const saveBtn = document.getElementById('btn-save-settings');

  if (!form) return;

  form.onsubmit = async (e) => {
    e.preventDefault();
    
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    
    const payload = {};
    
    // Only send keys if user entered new ones
    if (geminiKey && geminiKey.value.trim()) payload.gemini_key = geminiKey.value.trim();
    if (openaiKey && openaiKey.value.trim()) payload.openai_key = openaiKey.value.trim();
    
    if (llmProvider) payload.llm_provider = llmProvider.value;
    if (llmModel && llmModel.value.trim()) payload.llm_model = llmModel.value.trim();
    if (embeddingProvider) payload.embedding_provider = embeddingProvider.value;
    if (topK && topK.value) payload.top_k = parseInt(topK.value);
    if (chunkSize && chunkSize.value) payload.chunk_size = parseInt(chunkSize.value);
    if (chunkOverlap && chunkOverlap.value) payload.chunk_overlap = parseInt(chunkOverlap.value);
    
    try {
      await api.saveConfig(payload);
      showToast('Settings Saved', 'success', 'RAG pipeline configurations updated successfully.');
      
      // Clear inputs
      if (geminiKey) geminiKey.value = '';
      if (openaiKey) openaiKey.value = '';
      
      // Reload view
      await loadConfig();
    } catch (err) {
      showToast('Failed to save settings', 'error', err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Configurations';
    }
  };
}
