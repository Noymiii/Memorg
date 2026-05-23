"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  uploadDocument,
  queryKnowledgeBase,
  listDocuments,
  deleteDocument,
} from "./lib/api";
import type { Document, Source } from "./lib/api";
import Logo from "./components/Logo";

// ═══════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  duration_ms?: number;
  timestamp: Date;
}

// ═══════════════════════════════════════════════════════════════════════
// Main Page Component
// ═══════════════════════════════════════════════════════════════════════

export default function MemOrgApp() {
  // ── State ────────────────────────────────────────────────────────────
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isQuerying, setIsQuerying] = useState(false);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User-friendly UX states
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [isDragging, setIsDragging] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // ── Scroll to bottom on new messages ─────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isQuerying]);

  // ── Load documents on mount ──────────────────────────────────────────
  const fetchDocuments = useCallback(async () => {
    try {
      const docs = await listDocuments();
      setDocuments(docs);
    } catch {
      // Silently fail — documents list is not critical
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // ── Helper to upload multiple files ──────────────────────────────────
  const uploadMultipleFiles = async (files: FileList | File[]) => {
    const filesToUpload = Array.from(files).filter((file) => {
      const fileExt = file.name.split(".").pop()?.toLowerCase() || "";
      return fileExt === "pdf" || fileExt === "txt";
    });

    if (filesToUpload.length === 0) {
      setError("No valid PDF or TXT files selected.");
      return;
    }

    setIsUploading(true);
    setUploadProgress(`Uploading and processing ${filesToUpload.length} document(s)...`);
    setError(null);

    try {
      const results = await Promise.allSettled(
        filesToUpload.map((file) => uploadDocument(file))
      );

      const successes: string[] = [];
      const failures: string[] = [];
      let totalChunks = 0;
      let totalChars = 0;

      results.forEach((res, index) => {
        const file = filesToUpload[index];
        if (res.status === "fulfilled") {
          successes.push(res.value.filename);
          totalChunks += res.value.chunk_count;
          totalChars += res.value.text_length;
        } else {
          failures.push(`"${file.name}": ${res.reason?.message || "Upload failed"}`);
        }
      });

      if (successes.length > 0) {
        const sysMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `**System Update: Ingested ${successes.length} document(s)**\n\n${successes
            .map((f) => `- **${f}**`)
            .join("\n")}\n\n- **${totalChunks}** total knowledge chunks created\n- **${totalChars.toLocaleString()}** total characters extracted\n\nYou can now ask me questions about these documents.`,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, sysMsg]);
      }

      if (failures.length > 0) {
        setError(`Failed to upload ${failures.length} document(s):\n${failures.join("\n")}`);
      }

      await fetchDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk upload failed");
    } finally {
      setIsUploading(false);
      setUploadProgress("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // ── File Upload Handler ──────────────────────────────────────────────
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await uploadMultipleFiles(files);
  };

  // ── Query Handler ────────────────────────────────────────────────────
  const sendQuery = async (question: string) => {
    if (isQuerying) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsQuerying(true);
    setError(null);

    try {
      const response = await queryKnowledgeBase(question);

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response.answer,
        sources: response.sources,
        duration_ms: response.duration_ms,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "**System Notice**: Something went wrong while processing your question. Please try again.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
      setError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setIsQuerying(false);
      inputRef.current?.focus();
    }
  };

  const handleSendMessage = () => {
    const question = inputValue.trim();
    if (question) {
      sendQuery(question);
    }
  };

  const handleSendPreset = (presetText: string) => {
    sendQuery(presetText);
  };

  const handleClearChat = () => {
    setMessages([]);
    setError(null);
  };

  const handleCopyToClipboard = (text: string, msgId: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedMessageId(msgId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    });
  };

  const toggleSource = (key: string) => {
    setExpandedSources((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // ── Drag & Drop Handlers ─────────────────────────────────────────────
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    await uploadMultipleFiles(files);
  };

  // ── Key handler (Enter to send, Shift+Enter for newline) ─────────────
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // ── Delete Document Handler ──────────────────────────────────────────
  const handleDeleteDocument = async (doc: Document) => {
    try {
      await deleteDocument(doc.id);
      await fetchDocuments();
    } catch {
      setError("Failed to delete document");
    }
  };

  // ── Format file size ─────────────────────────────────────────────────
  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  // ═══════════════════════════════════════════════════════════════════════
  // Render
  // ═══════════════════════════════════════════════════════════════════════

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="flex h-screen overflow-hidden relative"
    >
      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 bg-[var(--bg-primary)]/90 backdrop-blur-md border-2 border-dashed border-[var(--accent)] z-50 flex flex-col items-center justify-center pointer-events-none">
          <div className="w-16 h-16 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center mb-4 animate-bounce">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <p className="text-lg font-medium text-[var(--text-primary)]">
            Drop your document here
          </p>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Supports PDF and TXT files
          </p>
        </div>
      )}
      <aside
        className={`
          ${sidebarOpen ? "w-72" : "w-0"}
          flex-shrink-0 border-r border-[var(--border-subtle)]
          bg-[var(--bg-secondary)] transition-[width] duration-300
          ease-[cubic-bezier(0.32,0.72,0,1)] overflow-hidden
          flex flex-col
        `}
      >
        {/* Sidebar header */}
        <div className="px-5 py-5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2 mb-4">
            <Logo className="h-7 w-auto" />
            <span className="text-xs font-semibold tracking-[0.15em] uppercase text-[var(--text-muted)] ml-1">
              Bank
            </span>
          </div>

          {/* Upload button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className={`
              w-full py-2.5 px-4 rounded-xl text-sm font-medium
              transition-[background-color,box-shadow,transform] duration-200 ease-out
              ${isUploading
                ? "bg-[var(--bg-card)] text-[var(--text-muted)] cursor-wait"
                : "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:scale-[0.98] pulse-glow"
              }
            `}
          >
            {isUploading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="32" strokeLinecap="round" />
                </svg>
                Processing...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                Upload Document
              </span>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.txt"
            onChange={handleFileUpload}
            className="hidden"
          />
          {uploadProgress && (
            <p className="mt-2 text-xs text-[var(--text-muted)] animate-fade-in-up">
              {uploadProgress}
            </p>
          )}
        </div>

        {/* Document list */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {documents.length === 0 ? (
            <div className="text-center py-12 px-4">
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[var(--bg-card)] flex items-center justify-center">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                  <polyline points="13 2 13 9 20 9" />
                </svg>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                No documents yet.
                <br />
                Upload PDFs or TXT files to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="
                    group flex items-start justify-between gap-2 px-3 py-2.5
                    rounded-lg hover:bg-[var(--bg-card)] transition-[background-color]
                    duration-150 ease-out cursor-default
                  "
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-[var(--text-primary)] truncate font-medium">
                      {doc.filename}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {doc.chunk_count} chunks · {formatBytes(doc.file_size_bytes)}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteDocument(doc)}
                    className="
                      opacity-0 group-hover:opacity-100 p-1 rounded-md
                      text-[var(--text-muted)] hover:text-[var(--error)]
                      hover:bg-[var(--error)]/10 transition-[background-color,color,opacity,transform] duration-150 ease-out active:scale-[0.92]
                    "
                    title="Delete document"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar footer */}
        <div className="px-4 py-3 border-t border-[var(--border-subtle)]">
          <p className="text-[10px] text-[var(--text-muted)] text-center">
            {documents.length} document{documents.length !== 1 ? "s" : ""} indexed
          </p>
        </div>
      </aside>

      {/* ── Main Chat Area ─────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg hover:bg-[var(--bg-card)] transition-[background-color,transform] duration-150 ease-out active:scale-[0.95]"
              title="Toggle sidebar"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <line x1="9" y1="3" x2="9" y2="21" />
              </svg>
            </button>
            <div className="flex items-center gap-3">
              <Logo className="h-7 w-auto" />
              <div className="h-4 w-[1px] bg-[var(--border-subtle)]" />
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Institutional Memory · AI-Powered
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <button
              onClick={handleClearChat}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--error)]/30 hover:bg-[var(--error)]/5 text-xs text-[var(--text-secondary)] hover:text-[var(--error)] transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.96]"
              title="Clear conversation"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              Clear Chat
            </button>
          )}
        </header>

        {/* Chat messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {messages.length === 0 && !isQuerying ? (
            /* ── Empty state ──────────────────────────────────────────── */
            <div className="flex flex-col items-center justify-center h-full animate-fade-in-up">
              <Logo className="w-56 h-auto mb-8" />
              <h2 className="text-xl font-semibold mb-2 text-[var(--text-primary)]">
                What do you want to remember?
              </h2>
              <p className="text-sm text-[var(--text-secondary)] max-w-md text-center leading-relaxed mb-8">
                Upload your organization&apos;s historical documents — SOPs, event reports, sponsor decks — then ask me anything about them.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg w-full">
                {[
                  "Who was our main sponsor for the 2023 Tech Summit?",
                  "What was the budget breakdown for last year's orientation?",
                  "What is the SOP for booking the auditorium?",
                  "List all past event committee heads from the reports.",
                ].map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendPreset(suggestion)}
                    className="
                      text-left px-4 py-3 rounded-xl border border-[var(--border-subtle)]
                      bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)]
                      hover:border-[var(--border-active)] text-sm text-[var(--text-secondary)]
                      hover:text-[var(--text-primary)] transition-[background-color,border-color,color,transform]
                      duration-200 ease-out active:scale-[0.98]
                    "
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* ── Message list ─────────────────────────────────────────── */
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((msg, idx) => (
                <div
                  key={msg.id}
                  className="animate-fade-in-up"
                  style={{ animationDelay: `${idx * 30}ms` }}
                >
                  {msg.role === "user" ? (
                    /* User message */
                    <div className="flex justify-end">
                      <div className="max-w-[75%] px-4 py-3 rounded-2xl rounded-br-md bg-[var(--accent)] text-white text-sm leading-relaxed">
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    /* Assistant message */
                    <div className="flex gap-3">
                      <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-[var(--bg-card)] border border-[var(--border-active)] flex items-center justify-center mt-0.5 shadow-sm">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0 group/msg relative">
                        <div className="text-sm text-[var(--text-primary)] leading-relaxed markdown-body pr-8">
                          {renderMarkdown(msg.content)}
                        </div>
                        <button
                          onClick={() => handleCopyToClipboard(msg.content, msg.id)}
                          className="absolute top-0 right-0 p-1.5 rounded-lg opacity-0 group-hover/msg:opacity-100 hover:bg-[var(--bg-card-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-[background-color,color,opacity,transform] duration-150 ease-out active:scale-[0.92]"
                          title="Copy answer"
                        >
                          {copiedMessageId === msg.id ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                          )}
                        </button>
                        {/* Source citations */}
                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                            <p className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)] mb-2">
                              Sources ({msg.sources.length} chunks · {msg.duration_ms}ms)
                            </p>
                            <div className="space-y-1.5">
                              {msg.sources.map((src, si) => {
                                const srcKey = `${msg.id}-${si}`;
                                const isExpanded = !!expandedSources[srcKey];
                                return (
                                  <div
                                    key={si}
                                    className="text-[11px] text-[var(--text-muted)] rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden transition-all duration-200"
                                  >
                                    <button
                                      onClick={() => toggleSource(srcKey)}
                                      className="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-[var(--bg-card-hover)] transition-colors duration-150"
                                    >
                                      <span className="flex items-center gap-1.5">
                                        <span className="text-[var(--accent)] font-semibold">
                                          {(src.similarity * 100).toFixed(0)}% match
                                        </span>
                                        <span className="text-[var(--text-muted)]">·</span>
                                        <span className="truncate max-w-[200px] sm:max-w-md font-medium text-[var(--text-secondary)]">
                                          {src.preview.slice(0, 60)}...
                                        </span>
                                      </span>
                                      <svg
                                        width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                                        className={`transform transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                                      >
                                        <polyline points="6 9 12 15 18 9" />
                                      </svg>
                                    </button>
                                    {isExpanded && (
                                      <div className="px-3 pb-3 pt-1 text-[var(--text-secondary)] border-t border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 whitespace-pre-wrap leading-relaxed">
                                        {src.preview}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Typing indicator */}
              {isQuerying && (
                <div className="flex gap-3 animate-fade-in-up">
                  <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-[var(--bg-card)] border border-[var(--border-active)] flex items-center justify-center shadow-sm">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </div>
                  <div className="px-4 py-3 rounded-2xl rounded-bl-md bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                    <div className="flex items-center gap-1.5">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="ml-2 text-xs text-[var(--text-muted)]">
                        Searching memory...
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-4 mb-2 px-4 py-2 rounded-xl bg-[var(--error)]/10 border border-[var(--error)]/20 text-sm text-[var(--error)] animate-fade-in-up">
            {error}
            <button
              onClick={() => setError(null)}
              className="ml-2 underline hover:no-underline"
            >
              dismiss
            </button>
          </div>
        )}

        {/* ── Input Area ───────────────────────────────────────────────── */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 backdrop-blur-md px-4 py-4">
          <div className="max-w-3xl mx-auto">
            <div className="
              flex items-end gap-3 p-2 rounded-2xl border border-[var(--border-subtle)]
              bg-[var(--bg-card)] focus-within:border-[var(--accent)]/40
              transition-colors duration-300
            ">
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your organization's history..."
                rows={1}
                className="
                  flex-1 bg-transparent text-sm text-[var(--text-primary)]
                  placeholder:text-[var(--text-muted)] resize-none outline-none
                  px-3 py-2 max-h-32
                "
                style={{
                  height: "auto",
                  minHeight: "36px",
                  // Auto-grow textarea
                  overflow: inputValue.split("\n").length > 3 ? "auto" : "hidden",
                }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = "auto";
                  target.style.height = `${Math.min(target.scrollHeight, 128)}px`;
                }}
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isQuerying}
                className={`
                  flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center
                  transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]
                  ${
                    inputValue.trim() && !isQuerying
                      ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:scale-[0.92]"
                      : "bg-[var(--bg-card-hover)] text-[var(--text-muted)] cursor-not-allowed"
                  }
                `}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
            <p className="text-center text-[10px] text-[var(--text-muted)] mt-2">
              Answers are based strictly on your uploaded documents. No hallucination.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Simple markdown renderer (no external deps)
// ═══════════════════════════════════════════════════════════════════════

function renderMarkdown(text: string): React.ReactNode {
  // Split by double newline for paragraphs
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let currentList: string[] = [];
  let listKey = 0;

  const flushList = () => {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`list-${listKey++}`} className="list-disc pl-5 mb-3">
          {currentList.map((item, i) => (
            <li key={i} className="mb-1">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Headers
    if (line.startsWith("### ")) {
      flushList();
      elements.push(<h3 key={i}>{renderInline(line.slice(4))}</h3>);
    } else if (line.startsWith("## ")) {
      flushList();
      elements.push(<h2 key={i}>{renderInline(line.slice(3))}</h2>);
    } else if (line.startsWith("# ")) {
      flushList();
      elements.push(<h1 key={i}>{renderInline(line.slice(2))}</h1>);
    }
    // List items
    else if (line.match(/^[-*]\s/)) {
      currentList.push(line.replace(/^[-*]\s/, ""));
    }
    // Empty line
    else if (line.trim() === "") {
      flushList();
    }
    // Regular paragraph
    else {
      flushList();
      elements.push(
        <p key={i} className="mb-2">
          {renderInline(line)}
        </p>
      );
    }
  }
  flushList();

  return <>{elements}</>;
}

function renderInline(text: string): React.ReactNode {
  // Bold + Code inline rendering
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={i}>{part.slice(1, -1)}</code>;
    }
    return part;
  });
}
