import type { ClipboardEvent, KeyboardEvent, RefObject } from 'react';

interface DraftPreviewPanelProps {
  subject: string;
  draftState: 'READY' | 'WRITING';
  draftStatus: string;
  isSpellchecking: boolean;
  subjectRef: RefObject<HTMLInputElement | null>;
  editorRef: RefObject<HTMLDivElement | null>;
  onSubjectChange: (val: string) => void;
  onCopyEmail: () => void;
  onCopySubject: () => void;
  onFixSpelling: () => void;
  onClearDraft: () => void;
  onButtonBackspace: () => void;
}

export function DraftPreviewPanel({
  subject,
  draftState,
  draftStatus,
  isSpellchecking,
  subjectRef,
  editorRef,
  onSubjectChange,
  onCopyEmail,
  onCopySubject,
  onFixSpelling,
  onClearDraft,
  onButtonBackspace,
}: DraftPreviewPanelProps) {
  function handlePaste(e: ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  }

  function handleEditorInput() {
    const el = editorRef.current;
    if (el && el.innerHTML === '<br>') {
      el.innerHTML = '';
    }
  }

  function handleActionButtonKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Backspace') {
      e.preventDefault();
      onButtonBackspace();
    }
  }

  return (
    <section className="glass-panel draft-panel" aria-labelledby="draft-title">
      <div className="panel-heading">
        <div>
          <h2 id="draft-title">Your draft</h2>
          <p>Review and edit before copying.</p>
        </div>
        <span className="draft-state" id="draftState">
          {draftState}
        </span>
      </div>

      <div className="field">
        <label htmlFor="subject">Subject</label>
        <input
          id="subject"
          ref={subjectRef}
          className="cdm-input"
          type="text"
          placeholder="Email subject will appear here"
          value={subject}
          onChange={(e) => onSubjectChange(e.target.value)}
        />
      </div>

      <div className="editor-label">
        <label htmlFor="emailEditor">Email</label>
        <span>Editable email body</span>
      </div>

      <div
        id="emailEditor"
        ref={editorRef}
        className="email-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Editable email draft"
        data-placeholder="Your generated email will appear here..."
        onPaste={handlePaste}
        onInput={handleEditorInput}
      />

      <div className="draft-actions">
        <button
          id="copyEmail"
          type="button"
          className="action-button"
          onClick={onCopyEmail}
          onKeyDown={handleActionButtonKeyDown}
        >
          <span aria-hidden="true">▣</span>
          <span>Copy email</span>
        </button>
        <button
          id="copySubject"
          type="button"
          className="action-button"
          onClick={onCopySubject}
          onKeyDown={handleActionButtonKeyDown}
        >
          <span aria-hidden="true">↗</span>
          <span>Copy subject</span>
        </button>
        <button
          id="fixSpelling"
          type="button"
          className="action-button"
          disabled={isSpellchecking}
          onClick={onFixSpelling}
          onKeyDown={handleActionButtonKeyDown}
        >
          <span aria-hidden="true">✧</span>
          <span>{isSpellchecking ? 'Checking...' : 'Fix spelling'}</span>
        </button>
        <button
          id="clearDraft"
          type="button"
          className="action-button clear-button"
          onClick={onClearDraft}
          onKeyDown={handleActionButtonKeyDown}
        >
          <span aria-hidden="true">⌫</span>
          <span>Clear draft</span>
        </button>
      </div>

      <p className="status draft-status" id="draftStatus" role="status" aria-live="polite">
        {draftStatus}
      </p>

      <div className="footer-note">
        <span className="pulse-dot" aria-hidden="true" />
        Review customer details before copying a draft into your email app.
      </div>
    </section>
  );
}
