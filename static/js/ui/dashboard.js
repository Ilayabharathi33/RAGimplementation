/**
 * Dashboard.js — System status and summary statistics.
 */
import { icons } from '../utils/icons.js';
import { formatTimestamp } from '../utils/helpers.js';
import * as store from '../store.js';
import * as api from '../api.js';

export async function renderDashboard() {
  const main = document.getElementById('main-content');
  if (!main) return;

  // Render Skeleton/Loading state
  main.innerHTML = `
    <div style="padding: 10px;">
      <h1>System Overview</h1>
      <p class="subtitle">Loading server configuration and document statistics...</p>
      <div class="dashboard-grid">
        <div class="glass-card skeleton" style="height: 100px;"></div>
        <div class="glass-card skeleton" style="height: 100px;"></div>
        <div class="glass-card skeleton" style="height: 100px;"></div>
      </div>
    </div>
  `;

  try {
    // Fetch latest documents & configuration
    const [docs, config] = await Promise.all([
      api.getDocuments(),
      api.getConfig()
    ]);
    
    // Save to store
    store.setState({ documents: docs, config: config });
    
    // Compute stats
    const totalDocs = docs.length;
    const totalChunks = docs.reduce((acc, doc) => acc + (doc.chunk_count || 0), 0);
    const llmProv = config.llm_provider.toUpperCase();
    const embProv = config.embedding_provider.toUpperCase();

    // Determine Greeting
    const hour = new Date().getHours();
    let greeting = "Good morning";
    if (hour >= 12 && hour < 18) greeting = "Good afternoon";
    if (hour >= 18) greeting = "Good evening";

    main.innerHTML = `
      <div class="dashboard-page">
        <header style="margin-bottom: 32px;">
          <h1>${greeting}, Analyst</h1>
          <p class="subtitle">Welcome to your document-aware Retrieval-Augmented Generation dashboard.</p>
        </header>

        <!-- Stats Grid -->
        <div class="dashboard-grid">
          <div class="glass-card stat-card glass-card-hover">
            <div class="stat-icon">${icons.document}</div>
            <div class="stat-info">
              <span class="stat-val">${totalDocs}</span>
              <span class="stat-lbl">Indexed Documents</span>
            </div>
          </div>
          
          <div class="glass-card stat-card glass-card-hover">
            <div class="stat-icon">${icons.chat}</div>
            <div class="stat-info">
              <span class="stat-val">${totalChunks}</span>
              <span class="stat-lbl">Parsed Text Chunks</span>
            </div>
          </div>
          
          <div class="glass-card stat-card glass-card-hover">
            <div class="stat-icon">${icons.settings}</div>
            <div class="stat-info">
              <span class="stat-val" style="font-size: 1.1rem; font-weight: 700; margin-top: 4px;">
                LLM: ${llmProv}<br>EMB: ${embProv}
              </span>
              <span class="stat-lbl">Pipeline Engine</span>
            </div>
          </div>
        </div>

        <div class="dashboard-action-area">
          <!-- Get Started Guide -->
          <div class="glass-card">
            <h3 style="margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
              <img src="https://cdn-icons-png.flaticon.com/512/2068/2068998.png" alt="chatbot icon" style="width: 20px; height: 20px; object-fit: contain;"> Getting Started Guide
            </h3>
            <div class="guide-steps" style="display: flex; flex-direction: column; gap: 20px; font-size: 0.95rem;">
              <div style="display: flex; gap: 16px;">
                <div style="width: 28px; height: 28px; border-radius: 50%; background-color: var(--olive-pale); 
                            display: flex; align-items: center; justify-content: center; font-weight: 600; color: var(--olive-primary); flex-shrink: 0;">
                  1
                </div>
                <div>
                  <h4 style="font-size: 0.95rem; font-weight: 600; margin-bottom: 2px;">Configure Keys</h4>
                  <p style="color: var(--text-secondary); font-size: 0.85rem;">
                    Visit the <a href="#/settings" style="color: var(--olive-primary); font-weight: 600; text-decoration: underline;">Settings</a> panel to provide your Gemini or OpenAI API credentials and set preferences.
                  </p>
                </div>
              </div>

              <div style="display: flex; gap: 16px;">
                <div style="width: 28px; height: 28px; border-radius: 50%; background-color: var(--olive-pale); 
                            display: flex; align-items: center; justify-content: center; font-weight: 600; color: var(--olive-primary); flex-shrink: 0;">
                  2
                </div>
                <div>
                  <h4 style="font-size: 0.95rem; font-weight: 600; margin-bottom: 2px;">Upload Source Documents</h4>
                  <p style="color: var(--text-secondary); font-size: 0.85rem;">
                    Go to <a href="#/documents" style="color: var(--olive-primary); font-weight: 600; text-decoration: underline;">Documents</a> and drag-and-drop PDFs, spreadsheet tables, or text notes to ingest.
                  </p>
                </div>
              </div>

              <div style="display: flex; gap: 16px;">
                <div style="width: 28px; height: 28px; border-radius: 50%; background-color: var(--olive-pale); 
                            display: flex; align-items: center; justify-content: center; font-weight: 600; color: var(--olive-primary); flex-shrink: 0;">
                  3
                </div>
                <div>
                  <h4 style="font-size: 0.95rem; font-weight: 600; margin-bottom: 2px;">Query Assistant</h4>
                  <p style="color: var(--text-secondary); font-size: 0.85rem;">
                    Enter the <a href="#/chat" style="color: var(--olive-primary); font-weight: 600; text-decoration: underline;">Chat Room</a> to ask questions and inspect retrieved source citations grounded in real-time.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <!-- Quick Actions / Log -->
          <div class="glass-card">
            <h3 style="margin-bottom: 16px;">System Catalog</h3>
            ${totalDocs === 0 ? `
              <div class="empty-state" style="padding: 24px 10px;">
                <div class="empty-icon">📁</div>
                <div class="empty-title">Catalog is empty</div>
                <p class="empty-desc" style="font-size: 0.8rem;">Upload files to view active files.</p>
              </div>
            ` : `
              <ul class="activity-feed">
                ${docs.slice(0, 4).map(doc => `
                  <li class="activity-item">
                    <div style="display: flex; flex-direction: column; overflow: hidden; padding-right: 10px;">
                      <span style="font-weight: 600; font-size: 0.85rem;" class="truncate">${doc.file_name}</span>
                      <span style="font-size: 0.75rem; color: var(--text-muted);">${formatTimestamp(doc.timestamp)}</span>
                    </div>
                    <span class="badge badge-${doc.file_type.substring(1)}" style="flex-shrink: 0;">
                      ${doc.chunk_count} chunks
                    </span>
                  </li>
                `).join('')}
              </ul>
              <div style="margin-top: 16px; text-align: center;">
                <a href="#/documents" class="btn btn-secondary" style="font-size: 0.8rem; padding: 6px 14px; width: 100%;">
                  Manage Catalog
                </a>
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  } catch (error) {
    main.innerHTML = `
      <div class="glass-card error-card" style="border-left: 4px solid var(--error);">
        <h2>Failed to connect to backend</h2>
        <p style="margin-top: 10px; color: var(--text-secondary);">
          Please ensure that your FastAPI Python server is running on the correct host and port.
        </p>
        <button class="btn btn-primary" id="btn-retry-dash" style="margin-top: 16px;">Retry Connection</button>
      </div>
    `;
    const btn = document.getElementById('btn-retry-dash');
    if (btn) btn.onclick = renderDashboard;
  }
}
