/**
 * Api.js — Client communication module for RAGbot backend.
 */

const BASE_URL = "";

async function request(endpoint, options = {}) {
  try {
    const res = await fetch(`${BASE_URL}${endpoint}`, options);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Server error: ${res.statusText}`);
    }
    return await res.json();
  } catch (error) {
    console.error(`API Error in ${endpoint}:`, error);
    throw error;
  }
}

export async function getDocuments() {
  return request("/api/documents");
}

export async function deleteDocument(filename) {
  return request(`/api/documents/${encodeURIComponent(filename)}`, {
    method: "DELETE"
  });
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);
  
  const res = await fetch(`${BASE_URL}/api/upload`, {
    method: "POST",
    body: formData
  });
  
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || "Upload failed");
  }
  return await res.json();
}

export async function queryAssistant(queryText) {
  return request("/api/query", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query: queryText })
  });
}

export async function getConfig() {
  return request("/api/config");
}

export async function saveConfig(configData) {
  return request("/api/config", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(configData)
  });
}
