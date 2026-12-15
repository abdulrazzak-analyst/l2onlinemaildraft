import type { FormEvent, KeyboardEvent, RefObject } from 'react';
import type { FormatOption, TitleOption } from '../utils/draftBuilder';

export interface CustomerDetailsRefs {
  format: RefObject<HTMLSelectElement | null>;
  title: RefObject<HTMLSelectElement | null>;
  customerName: RefObject<HTMLInputElement | null>;
  phone: RefObject<HTMLInputElement | null>;
  query: RefObject<HTMLTextAreaElement | null>;
  includeSolution: RefObject<HTMLInputElement | null>;
  solution: RefObject<HTMLTextAreaElement | null>;
  includeHelp: RefObject<HTMLInputElement | null>;
  helpLink: RefObject<HTMLInputElement | null>;
  createBtn: RefObject<HTMLButtonElement | null>;
}

interface CustomerDetailsPanelProps {
  format: FormatOption;
  title: TitleOption;
  customerName: string;
  phone: string;
  query: string;
  includeSolution: boolean;
  solutionText: string;
  includeHelp: boolean;
  helpLink: string;
  isSubmitting: boolean;
  createStatus: string;
  refs: CustomerDetailsRefs;
  onFormatChange: (val: FormatOption) => void;
  onTitleChange: (val: TitleOption) => void;
  onCustomerNameChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onQueryChange: (val: string) => void;
  onIncludeSolutionChange: (val: boolean) => void;
  onSolutionTextChange: (val: string) => void;
  onIncludeHelpChange: (val: boolean) => void;
  onHelpLinkChange: (val: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export function CustomerDetailsPanel({
  format,
  title,
  customerName,
  phone,
  query,
  includeSolution,
  solutionText,
  includeHelp,
  helpLink,
  isSubmitting,
  createStatus,
  refs,
  onFormatChange,
  onTitleChange,
  onCustomerNameChange,
  onPhoneChange,
  onQueryChange,
  onIncludeSolutionChange,
  onSolutionTextChange,
  onIncludeHelpChange,
  onHelpLinkChange,
  onSubmit,
}: CustomerDetailsPanelProps) {
  function getVisibleFields(): HTMLElement[] {
    const candidates: Array<HTMLElement | null> = [
      refs.format.current,
      refs.title.current,
      refs.customerName.current,
      ...(format === '4' ? [] : [refs.phone.current]),
      refs.query.current,
      ...(includeSolution ? [refs.solution.current] : []),
      ...(includeHelp ? [refs.helpLink.current] : []),
      refs.createBtn.current,
    ];
    return candidates.filter(
      (el): el is HTMLElement =>
        el !== null && !(el as HTMLButtonElement).disabled && !el.hidden
    );
  }

  function moveFocus(from: HTMLElement, dir: 1 | -1) {
    const arr = getVisibleFields();
    const idx = arr.indexOf(from);
    const target = idx >= 0 ? arr[idx + dir] : undefined;
    if (target) {
      target.focus();
      return;
    }
    // Graceful navigation when a toggle checkbox is focused via Tab
    if (from === refs.includeSolution.current) {
      if (dir === -1) refs.query.current?.focus();
      else (includeSolution ? refs.solution.current : refs.createBtn.current)?.focus();
    } else if (from === refs.includeHelp.current) {
      if (dir === -1) (includeSolution ? refs.solution.current : refs.query.current)?.focus();
      else (includeHelp ? refs.helpLink.current : refs.createBtn.current)?.focus();
    }
  }

  function handleFieldKeyDown(e: KeyboardEvent<HTMLElement>) {
    const el = e.currentTarget as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      moveFocus(el, 1);
    } else if (
      e.key === 'Backspace' &&
      ((el.value || '').length === 0 ||
        (el as HTMLInputElement).type === 'checkbox' ||
        el.tagName === 'SELECT')
    ) {
      e.preventDefault();
      moveFocus(el, -1);
    }
  }

  function handleButtonKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Backspace') {
      e.preventDefault();
      moveFocus(e.currentTarget, -1);
    }
  }

  return (
    <section className="glass-panel details-panel" aria-labelledby="details-title">
      <div className="panel-heading">
        <div>
          <h2 id="details-title">Customer details</h2>
          <p>Enter the customer information below.</p>
        </div>
      </div>

      <form id="draftForm" autoComplete="off" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="format">Format</label>
          <select
            id="format"
            ref={refs.format}
            className="cdm-select"
            value={format}
            onChange={(e) => onFormatChange(e.target.value as FormatOption)}
            onKeyDown={handleFieldKeyDown}
          >
            <option value="1">Not reachable</option>
            <option value="2">Customer not in front of system</option>
            <option value="3">Need to discuss more</option>
            <option value="4">Call connected to Tally Tara</option>
          </select>
        </div>

        <div className="two-fields">
          <div className="field">
            <label htmlFor="title">Title</label>
            <select
              id="title"
              ref={refs.title}
              className="cdm-select"
              value={title}
              onChange={(e) => onTitleChange(e.target.value as TitleOption)}
              onKeyDown={handleFieldKeyDown}
            >
              <option value="Mr.">Mr.</option>
              <option value="Ms.">Ms.</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="customerName">Customer name</label>
            <input
              id="customerName"
              ref={refs.customerName}
              className="cdm-input"
              type="text"
              placeholder="Enter customer name"
              value={customerName}
              onChange={(e) => onCustomerNameChange(e.target.value)}
              onKeyDown={handleFieldKeyDown}
            />
          </div>
        </div>

        <div className="field" id="numberField" hidden={format === '4'}>
          <label htmlFor="phone">Contact number</label>
          <input
            id="phone"
            ref={refs.phone}
            className="cdm-input"
            type="text"
            inputMode="tel"
            placeholder="e.g. 9892369087, 9920022335"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            onKeyDown={handleFieldKeyDown}
          />
        </div>

        <div className="field">
          <label htmlFor="query">Customer query</label>
          <textarea
            id="query"
            ref={refs.query}
            className="cdm-textarea"
            rows={5}
            placeholder="Paste the customer's query, email or conversation..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={handleFieldKeyDown}
          />
        </div>

        <div className="toggle-row">
          <label className="switch-label" htmlFor="includeSolution">
            <input
              id="includeSolution"
              ref={refs.includeSolution}
              type="checkbox"
              checked={includeSolution}
              onChange={(e) => onIncludeSolutionChange(e.target.checked)}
              onKeyDown={handleFieldKeyDown}
            />
            <span className="switch" aria-hidden="true" />
            <span>
              <strong>Include solution steps</strong>
              <small>Add your own solution or let AI suggest steps.</small>
            </span>
          </label>
        </div>

        <div className="field conditional" id="solutionWrap" hidden={!includeSolution}>
          <label htmlFor="solution">Solution</label>
          <textarea
            id="solution"
            ref={refs.solution}
            className="cdm-textarea"
            rows={3}
            placeholder="Type or paste your solution. Leave empty to have steps written for you."
            value={solutionText}
            onChange={(e) => onSolutionTextChange(e.target.value)}
            onKeyDown={handleFieldKeyDown}
          />
        </div>

        <div className="toggle-row">
          <label className="switch-label" htmlFor="includeHelp">
            <input
              id="includeHelp"
              ref={refs.includeHelp}
              type="checkbox"
              checked={includeHelp}
              onChange={(e) => onIncludeHelpChange(e.target.checked)}
              onKeyDown={handleFieldKeyDown}
            />
            <span className="switch" aria-hidden="true" />
            <span>
              <strong>Add Tally Help article</strong>
              <small>Include a clickable help article link.</small>
            </span>
          </label>
        </div>

        <div className="field conditional" id="helpWrap" hidden={!includeHelp}>
          <label htmlFor="helpLink">Help article link</label>
          <input
            id="helpLink"
            ref={refs.helpLink}
            className="cdm-input"
            type="url"
            placeholder="https://..."
            value={helpLink}
            onChange={(e) => onHelpLinkChange(e.target.value)}
            onKeyDown={handleFieldKeyDown}
          />
        </div>

        <p className="keyboard-hint">
          Enter: next box. Backspace in an empty box: previous box. Shift+Enter: new line.
        </p>

        <button
          className="primary-button"
          id="createBtn"
          ref={refs.createBtn}
          type="submit"
          disabled={isSubmitting}
          onKeyDown={handleButtonKeyDown}
        >
          <span>{isSubmitting ? 'Writing the draft...' : 'Create draft'}</span>
          <span aria-hidden="true">↗</span>
        </button>

        <p className="status" id="createStatus" role="status" aria-live="polite">
          {createStatus}
        </p>
      </form>
    </section>
  );
}
