/**
 * Documents.js — Handles document uploading, listing, and deletion.
 */
import { icons } from '../utils/icons.js';
import { formatTimestamp, formatBytes } from '../utils/helpers.js';
import { showToast } from './components.js';
import * as store from '../store.js';
import * as api from '../api.js';

export async function renderDocuments() {
  const main = document.getElementById('main-content');
  if (!main) return;

  main.innerHTML = `
    <div class="documents-page">
      <header style="margin-bottom: 32px;">
        <h1>Documents Catalog</h1>
        <p class="subtitle">Upload and manage source documents for the retrieval pipeline.</p>
      </header>

      <div class="doc-manager-layout">
        <!-- Left Pane: Uploader -->
        <div class="glass-card">
          <h3 style="margin-bottom: 16px;">Add Document</h3>
          
          <div class="upload-zone" id="drop-zone">
            <span class="upload-icon">📤</span>
            <div class="upload-text">Drag & drop file here</div>
            <div class="upload-subtext">or click to select from your files</div>
            <div class="upload-subtext" style="margin-top: 10px; font-weight: 500; color: var(--olive-primary);">
              Supported: PDF, Excel, CSV, TXT, MD
            </div>
            <input type="file" id="file-input" class="hidden" accept=".pdf,.xlsx,.xls,.csv,.txt,.md" />
          </div>
          
          <div id="upload-progress-area" class="hidden" style="margin-top: 16px;">
            <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 6px;">
              <span id="upload-filename" class="truncate" style="max-width: 70%;">document.pdf</span>
              <span id="upload-percent">Parsing...</span>
            </div>
            <div style="height: 6px; background-color: var(--bg-secondary); border-radius: var(--radius-full); overflow: hidden;">
              <div id="upload-progress-bar" style="height: 100%; width: 30%; background-color: var(--olive-primary); border-radius: var(--radius-full); transition: width 0.2s;"></div>
            </div>
            <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 6px;" id="upload-status-text">
              Reading file & computing vectors...
            </div>
          </div>
        </div>

        <!-- Right Pane: Table of Docs -->
        <div class="glass-card doc-list-card">
          <h3 style="margin-bottom: 16px;">Indexed Catalog</h3>
          <div id="catalog-list-container">
            <!-- Dynamic Catalog Table -->
            <div class="skeleton" style="height: 250px; border-radius: 12px;"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Bind Upload Events
  initUploader();
  
  // Load and Render Catalog list
  await loadAndRenderCatalog();
}

async function loadAndRenderCatalog() {
  const container = document.getElementById('catalog-list-container');
  if (!container) return;

  try {
    const docs = await api.getDocuments();
    store.setState({ documents: docs });

    if (docs.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📁</div>
          <div class="empty-title">No documents indexed</div>
          <p class="empty-desc">
            Your catalog is currently empty. Upload files in the left panel to populate the RAG assistant knowledge base.
          </p>
        </div>
      `;
      return;
    }

    // Build Table
    let tableHtml = `
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>File Name</th>
              <th>Format</th>
              <th>Date Indexed</th>
              <th>Chunks</th>
              <th style="text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
    `;

    docs.forEach(doc => {
      const typeClass = doc.file_type.replace('.', '').toLowerCase();
      tableHtml += `
        <tr>
          <td style="font-weight: 600; max-width: 260px;" class="truncate" title="${doc.file_name}">
            ${doc.file_name}
          </td>
          <td>
            <span class="badge badge-${typeClass}">${doc.file_type.toUpperCase()}</span>
          </td>
          <td style="color: var(--text-secondary); font-size: 0.85rem;">
            ${formatTimestamp(doc.timestamp)}
          </td>
          <td style="font-weight: 500;">
            ${doc.chunk_count}
          </td>
          <td style="text-align: right;">
            <button class="btn btn-danger btn-delete-doc" data-filename="${encodeURIComponent(doc.file_name)}" 
                    style="padding: 6px; box-shadow: none; border-radius: var(--radius-sm);" title="Delete document">
              ${icons.trash}
            </button>
          </td>
        </tr>
      `;
    });

    tableHtml += `
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = tableHtml;

    // Bind Delete buttons
    const deleteBtns = container.querySelectorAll('.btn-delete-doc');
    deleteBtns.forEach(btn => {
      btn.onclick = async (e) => {
        const filename = decodeURIComponent(btn.dataset.filename);
        if (confirm(`Are you sure you want to delete "${filename}" from the database? This will clear its associated embeddings.`)) {
          btn.disabled = true;
          btn.innerHTML = '...';
          try {
            await api.deleteDocument(filename);
            showToast('Document Deleted', 'success', `"${filename}" has been cleared from vector database.`);
            await loadAndRenderCatalog();
          } catch (err) {
            showToast('Failed to delete', 'error', err.message);
            btn.disabled = false;
            btn.innerHTML = icons.trash;
          }
        }
      };
    });

  } catch (error) {
    container.innerHTML = `
      <div class="empty-state" style="color: var(--error);">
        <div class="empty-icon">⚠️</div>
        <div class="empty-title">Error fetching catalog</div>
        <p class="empty-desc">${error.message}</p>
      </div>
    `;
  }
}

function initUploader() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  
  if (!dropZone || !fileInput) return;

  dropZone.onclick = () => fileInput.click();

  // Drag Events
  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    }, false);
  });

  // Drop File handler
  dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      handleUpload(files[0]);
    }
  }, false);

  // Input File handler
  fileInput.onchange = () => {
    if (fileInput.files.length > 0) {
      handleUpload(fileInput.files[0]);
    }
  };
}

async function handleUpload(file) {
  const progressArea = document.getElementById('upload-progress-area');
  const filenameEl = document.getElementById('upload-filename');
  const percentEl = document.getElementById('upload-percent');
  const progressBar = document.getElementById('upload-progress-bar');
  const statusText = document.getElementById('upload-status-text');
  const dropZone = document.getElementById('drop-zone');

  if (!progressArea || !filenameEl || !percentEl || !progressBar || !statusText || !dropZone) return;

  // Frontend File Extension validation
  const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
  const acceptedTypes = [".pdf", ".xlsx", ".xls", ".csv", ".txt", ".md"];
  
  if (!acceptedTypes.includes(ext)) {
    showToast(
      'Upload Rejected', 
      'error', 
      'Unsupported file type. Please upload a PDF, Excel, or text file.'
    );
    return;
  }

  // Setup uploading state
  store.setState({ isUploading: true });
  dropZone.style.pointerEvents = 'none';
  dropZone.style.opacity = '0.5';
  progressArea.classList.remove('hidden');
  filenameEl.textContent = file.name;
  percentEl.textContent = 'Uploading...';
  progressBar.style.width = '30%';
  statusText.textContent = 'Transmitting document to server...';

  try {
    const res = await api.uploadDocument(file);
    
    // Complete State
    progressBar.style.width = '100%';
    percentEl.textContent = 'Completed';
    statusText.textContent = `File split into ${res.chunk_count} chunks and embedded successfully!`;
    showToast('Document Indexed', 'success', `"${file.name}" has been added to vector store.`);
    
    // Reload database
    await loadAndRenderCatalog();
    
    // Hide panel after 2 seconds
    setTimeout(resetUploader, 2500);

  } catch (err) {
    progressBar.style.width = '100%';
    progressBar.style.backgroundColor = 'var(--error)';
    percentEl.textContent = 'Failed';
    statusText.textContent = err.message;
    showToast('Parsing Failed', 'error', err.message);
    
    setTimeout(resetUploader, 4000);
  }
}

function resetUploader() {
  const progressArea = document.getElementById('upload-progress-area');
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');

  store.setState({ isUploading: false });
  if (progressArea) progressArea.classList.add('hidden');
  if (dropZone) {
    dropZone.style.pointerEvents = 'auto';
    dropZone.style.opacity = '1';
  }
  if (fileInput) fileInput.value = '';
  
  const progressBar = document.getElementById('upload-progress-bar');
  if (progressBar) {
    progressBar.style.width = '0%';
    progressBar.style.backgroundColor = 'var(--olive-primary)';
  }
}
