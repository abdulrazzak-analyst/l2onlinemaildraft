import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUpRight, Check, ChevronDown, Mail, Sparkles } from 'lucide-react';
import { CustomerDetailsPanel } from './components/CustomerDetailsPanel';
import { DraftPreviewPanel } from './components/DraftPreviewPanel';
import { analyzeQueryApi, spellcheckApi } from './services/api';
import { LearningPanel } from './components/LearningPanel';
import { readMemory, writeMemory } from './services/correctionMemory';
import { buildDraftHtml } from './utils/draftBuilder';
import type { FormatOption, TitleOption } from './utils/draftBuilder';

type Screen = 'mail' | 'assistant' | 'corrector' | 'learning';

const screenItems = [
  { id: 'mail', label: 'Mail', description: 'Customer reply drafts', Icon: Mail },
  { id: 'assistant', label: 'Assistant', description: 'How the workspace works', Icon: Sparkles },
  { id: 'corrector', label: 'Query Corrector', description: 'Polish spelling and grammar', Icon: Check },
  { id: 'learning', label: 'Teach & Settings', description: 'Save examples and local AI settings', Icon: Sparkles },
] as const;
function tokenizeForDiff(text: string): string[] {
  return text.match(/\s+|[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*|[^\s]/gu) ?? [];
}
function renderCorrectionDiff(original: string, corrected: string) {
  const before=tokenizeForDiff(original), after=tokenizeForDiff(corrected);
  if(before.length*after.length>700000)return <mark>{corrected}</mark>;
  const rows=Array.from({length:before.length+1},()=>new Uint16Array(after.length+1));
  for(let i=before.length-1;i>=0;i--)for(let j=after.length-1;j>=0;j--)rows[i][j]=before[i]===after[j]?rows[i+1][j+1]+1:Math.max(rows[i+1][j],rows[i][j+1]);
  const changed=new Set<number>();let i=0,j=0;
  while(i<before.length||j<after.length){if(i<before.length&&j<after.length&&before[i]===after[j]){i++;j++;}else if(j<after.length&&(i===before.length||rows[i][j+1]>=rows[i+1][j]))changed.add(j++);else i++;}
  return after.map((token,index)=>changed.has(index)?<mark key={index}>{token}</mark>:<span key={index}>{token}</span>);
}

export default function App() {
  const [format, setFormat] = useState<FormatOption>('1');
  const [title, setTitle] = useState<TitleOption>('Mr.');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [query, setQuery] = useState('');
  const [includeSolution, setIncludeSolution] = useState(false);
  const [solutionText, setSolutionText] = useState('');
  const [includeHelp, setIncludeHelp] = useState(false);
  const [helpLink, setHelpLink] = useState('');

  const [subject, setSubject] = useState('');
  const [draftState, setDraftState] = useState<'READY' | 'WRITING'>('READY');
  const [createStatus, setCreateStatus] = useState('');
  const [draftStatus, setDraftStatus] = useState('Your draft will appear here.');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSpellchecking, setIsSpellchecking] = useState(false);
  const [activeScreen, setActiveScreen] = useState<Screen>('mail');
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [correctorInput, setCorrectorInput] = useState('');
  const [correctorOutput, setCorrectorOutput] = useState('');
  const [correctorStatus, setCorrectorStatus] = useState('');
  const [isCorrecting, setIsCorrecting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const formatRef = useRef<HTMLSelectElement>(null);
  const titleRef = useRef<HTMLSelectElement>(null);
  const customerNameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const queryRef = useRef<HTMLTextAreaElement>(null);
  const includeSolutionRef = useRef<HTMLInputElement>(null);
  const solutionRef = useRef<HTMLTextAreaElement>(null);
  const includeHelpRef = useRef<HTMLInputElement>(null);
  const helpLinkRef = useRef<HTMLInputElement>(null);
  const createBtnRef = useRef<HTMLButtonElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeMenu(event: MouseEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenuOpen(false);
    }
    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    let lastY = window.scrollY;
    function handleScroll() {
      const currentY = window.scrollY;
      const delta = currentY - lastY;
      if (currentY < 64) {
        setHeaderHidden(false);
        lastY = currentY;
        return;
      }
      if (Math.abs(delta) >= 5) {
        if (delta > 0) {
          setHeaderHidden(true);
          setMenuOpen(false);
        } else {
          setHeaderHidden(false);
        }
        lastY = currentY;
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  function selectScreen(screen: Screen) {
    setActiveScreen(screen);
    setMenuOpen(false);
  }

  async function handleCorrectQuery() {
    if (!correctorInput.trim()) { setCorrectorStatus('Paste or type a sentence first.'); return; }
    if (correctorInput.length > 3000) { setCorrectorStatus('Keep the text under 3,000 characters.'); return; }
    setCorrectorStatus('');
    setIsCorrecting(true);
    setCorrectorOutput('');
    try {
      const response = await spellcheckApi([correctorInput]);
      setCorrectorOutput(response.texts[0]);
      setCorrectorStatus(response.notice || (response.texts[0] === correctorInput.trim()
        ? 'No changes were needed.'
        : 'Review the highlighted spelling and grammar changes.'));
    } catch {
      setCorrectorStatus('AI correction is unavailable right now. Please try again.');
    } finally { setIsCorrecting(false); }
  }

  async function handleCopyCorrectedQuery() {
    if (!correctorOutput) return;
    try { await navigator.clipboard.writeText(correctorOutput); setCorrectorStatus('Corrected text copied.'); }
    catch { setCorrectorStatus('Could not access the clipboard. Select the corrected text and copy it.'); }
  }

  function handleUseCorrectedQuery() {
    if (!correctorOutput) return;
    setQuery(correctorOutput);
    setCreateStatus('Corrected query added. Create a draft to use it.');
    setDraftStatus('Your draft will appear here.');
    selectScreen('mail');
    setTimeout(() => queryRef.current?.focus(), 0);
  }

  function renderEmail(html: string) {
    if (editorRef.current) {
      editorRef.current.innerHTML = html.replace(/\n/g, '<br>');
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateStatus('');
    setDraftStatus('');

    if (!query.trim()) {
      setCreateStatus('Enter the customer query first.');
      queryRef.current?.focus();
      return;
    }

    if (format !== '4' && !phone.trim()) {
      setCreateStatus('Enter the contact number first.');
      phoneRef.current?.focus();
      return;
    }

    if (includeHelp && !/^https:\/\//i.test(helpLink.trim())) {
      setCreateStatus(
        'Paste the full help article link (starting with https://), or untick that box.'
      );
      helpLinkRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setCreateStatus('Writing the draft...');
    setDraftState('WRITING');

    let result: { query: string; subject: string; steps: string; notice?: string };
    let smart = true;

    try {
      result = await analyzeQueryApi({
        query,
        format: Number(format),
        wantSteps: includeSolution && !solutionText.trim(),
      });
    } catch {
      smart = false;
      result = {
        query: query.trim(),
        subject: 'Follow-up regarding customer query',
        steps: '',
      };
    }

    const aiSteps = result.steps || '';
    setSubject(result.subject);
    renderEmail(
      buildDraftHtml({
        format,
        title,
        customerName,
        phone,
        query: result.query,
        includeSolution,
        solutionText,
        aiSteps,
        includeHelp,
        helpLink,
      })
    );

    setDraftState('READY');
    setCreateStatus(
      smart
        ? (result.notice || (includeSolution && !solutionText.trim() && !aiSteps ? 'Draft ready. Add your solution steps manually or enable local AI in the Windows app.' : 'Draft ready.'))
        : 'Correction was unavailable, so your query was inserted as typed.'
    );

    if (includeSolution && !solutionText.trim() && aiSteps) {
      setDraftStatus('Check the steps in TallyPrime before sending.');
    } else {
      setDraftStatus('Draft ready for review.');
    }

    setIsSubmitting(false);
  }

  async function handleCopySubject() {
    try {
      await navigator.clipboard.writeText(subject);
      setDraftStatus('Subject copied.');
    } catch {
      subjectRef.current?.select();
      setDraftStatus('Text selected. Press Ctrl+C to copy.');
    }
  }

  async function handleCopyEmail() {
    const editor = editorRef.current;
    if (!editor) return;

    const html = `<div style="font-family:Arial,sans-serif;font-size:10.5pt;font-weight:normal;color:#000000">${editor.innerHTML}</div>`;
    const linkText = helpLink.trim() ? `Click here (${helpLink.trim()})` : 'Click here';
    const plain = editor.innerText.replace(/Click here/g, linkText);

    try {
      if (navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([plain], { type: 'text/plain' }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(plain);
      }
      setDraftStatus('Copied with formatting.');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(editor);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      setDraftStatus('Text selected. Press Ctrl+C to copy.');
    }
  }

  async function handleFixSpelling() {
    const editor = editorRef.current;
    if (!editor) return;

    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!node.parentElement?.closest('a')) {
        textNodes.push(node);
      }
    }

    const pieces = textNodes.map((n) => n.nodeValue || '');
    if (!pieces.some((x) => x.trim())) {
      setDraftStatus('Create a draft first.');
      return;
    }

    setIsSpellchecking(true);
    setDraftStatus('Checking spelling...');

    try {
      const out = await spellcheckApi(pieces);
      textNodes.forEach((node, i) => {
        node.nodeValue = out.texts[i];
      });
      setDraftStatus(out.notice || 'Spelling checked. Please read the draft once before sending.');
    } catch {
      setDraftStatus('Spelling service is unavailable. Please try again later.');
    } finally {
      setIsSpellchecking(false);
    }
  }

  function handleClearDraft() {
    setSubject('');
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
    }
    setCustomerName('');
    setPhone('');
    setQuery('');
    setSolutionText('');
    setHelpLink('');
    setIncludeSolution(false);
    setIncludeHelp(false);
    setFormat('1');
    setTitle('Mr.');
    setCreateStatus('Draft and customer details cleared.');
    setDraftStatus('');
    setDraftState('READY');
    setTimeout(() => {
      customerNameRef.current?.focus();
    }, 0);
  }

  return (
    <>
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />

      <main className="shell">
        <header className={`topbar${headerHidden ? ' topbar-hidden' : ''}`}>
          <div className="topbar-brand">
            <div className="brand-menu-wrap" ref={menuRef}>
              <button className="brand-menu-button" id="brandMenuButton" type="button" aria-label="Open L2 workspace menu" title="L2 workspace menu" aria-haspopup="true" aria-expanded={menuOpen} aria-controls="brandMenu" onClick={() => setMenuOpen((open) => !open)}>
                <span className="brand-word">L2</span><span className="brand-caret" aria-hidden="true"><ChevronDown size={15} strokeWidth={2.4} /></span>
              </button>
              {menuOpen && <nav className="brand-dropdown" id="brandMenu" aria-label="Main menu">
                <div className="brand-dropdown-head">
                  <span className="dropdown-brand-mark" aria-hidden="true"><span>L2</span><i /></span>
                  <span className="dropdown-head-copy"><small>SUPPORT WORKSPACE</small><strong>Choose a tool</strong></span>
                </div>
                <div className="dropdown-divider" />
                <div className="menu-entry-list">
                  {screenItems.map(({ id, label, description, Icon }) => (
                    <button key={id} className="menu-entry" type="button" aria-current={activeScreen === id ? 'page' : undefined} onClick={() => selectScreen(id)}>
                      <span className="menu-entry-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.9} /></span>
                      <span className="menu-entry-copy"><strong>{label}</strong><small>{description}</small></span>
                      <ArrowUpRight className="menu-entry-arrow" size={15} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <div className="dropdown-footnote"><span className="dropdown-status-dot" />Draft <span>·</span> review <span>·</span> copy</div>
              </nav>}
            </div>
            <div className="topbar-copy">
              <span className="eyebrow">L2 Support Desk</span>
              <h1>L2 Online Mail Draft Creator</h1>
              <p className="subtitle">{activeScreen === 'mail' ? 'Create a customer reply, review it, then copy it to your mail app.' : activeScreen === 'assistant' ? 'Learn how the draft creator works.' : 'Correct spelling and grammar before using a query in your draft.'}</p>
            </div>
          </div>
          <div className="header-spotlight" aria-label="Workspace ready to use">
            <span className="spotlight-icon" aria-hidden="true"><Sparkles size={17} strokeWidth={1.9} /></span>
            <span className="spotlight-copy"><small>YOUR WORKSPACE</small><strong>Draft. Review. Reply.</strong></span>
            <span className="spotlight-orbit" aria-hidden="true"><i /><i /><i /></span>
          </div>
        </header>

        <div className="workspace" hidden={activeScreen !== 'mail'}>
          <CustomerDetailsPanel
            format={format}
            title={title}
            customerName={customerName}
            phone={phone}
            query={query}
            includeSolution={includeSolution}
            solutionText={solutionText}
            includeHelp={includeHelp}
            helpLink={helpLink}
            isSubmitting={isSubmitting}
            createStatus={createStatus}
            refs={{
              format: formatRef,
              title: titleRef,
              customerName: customerNameRef,
              phone: phoneRef,
              query: queryRef,
              includeSolution: includeSolutionRef,
              solution: solutionRef,
              includeHelp: includeHelpRef,
              helpLink: helpLinkRef,
              createBtn: createBtnRef,
            }}
            onFormatChange={setFormat}
            onTitleChange={setTitle}
            onCustomerNameChange={setCustomerName}
            onPhoneChange={setPhone}
            onQueryChange={setQuery}
            onIncludeSolutionChange={setIncludeSolution}
            onSolutionTextChange={setSolutionText}
            onIncludeHelpChange={setIncludeHelp}
            onHelpLinkChange={setHelpLink}
            onSubmit={handleSubmit}
          />

          <DraftPreviewPanel
            subject={subject}
            draftState={draftState}
            draftStatus={draftStatus}
            isSpellchecking={isSpellchecking}
            subjectRef={subjectRef}
            editorRef={editorRef}
            onSubjectChange={setSubject}
            onCopyEmail={handleCopyEmail}
            onCopySubject={handleCopySubject}
            onFixSpelling={handleFixSpelling}
            onClearDraft={handleClearDraft}
            onButtonBackspace={() => createBtnRef.current?.focus()}
          />
        </div>
        {activeScreen==='assistant' ? (
          <section className="secondary-screen assistant-screen" aria-labelledby="assistant-title">
            <section className="glass-panel assistant-welcome">
              <div><p className="eyebrow">ASSISTANT</p><h2 id="assistant-title">Customer replies, made clearer.</h2><p>Use the AI draft builder for Tally support replies, or open Query Corrector to polish text before creating a draft.</p></div>
              <button className="primary-button assistant-open-mail" type="button" onClick={() => selectScreen('mail')}><span>Open Mail</span><span aria-hidden="true">↗</span></button>
            </section>
            <div className="assistant-info-grid">
              <section className="glass-panel info-panel"><h2>How it works</h2><ul className="workflow-list"><li>Enter the customer details and query.</li><li>The built-in corrector prepares a subject and cleans the query. Local AI can suggest steps in the Windows app.</li><li>Review and edit the reply, then copy it into your email app.</li></ul></section>
              <section className="glass-panel info-panel"><h2>Frequently asked questions</h2>
                <details><summary>Does this app send email?</summary><p>No. It creates and copies draft text. You send it from the mail app you choose.</p></details>
                <details><summary>Where does AI correction happen?</summary><p>The built-in corrector runs on your device. If you enable local AI in the Windows app, text is sent to Ollama on this computer.</p></details>
                <details><summary>Does the app save my draft?</summary><p>Draft text remains in the open page. It is not saved to an app database.</p></details>
              </section>
            </div>
            <section className="glass-panel demo-panel"><div><p className="eyebrow">DEMO VIDEO</p><h2>See the draft editor in action</h2><p>Add a YouTube or Vimeo link here when your walkthrough is ready.</p></div><div className="demo-placeholder" aria-label="Demo video placeholder">▶</div></section>
          </section>
        ) : activeScreen === 'learning' ? <LearningPanel /> : activeScreen === 'corrector' ? (
          <section className="secondary-screen query-screen" aria-labelledby="corrector-title">
            <section className="glass-panel corrector-panel">
              <div className="screen-heading"><div><p className="eyebrow">QUERY CORRECTOR</p><h2 id="corrector-title">Correct spelling and grammar</h2><p>Paste any sentence or paragraph. The built-in corrector checks common spelling and grammar issues. Review every change.</p></div></div>
              <label className="field corrector-field" htmlFor="correctorInput"><span>Text to correct</span>
                <textarea id="correctorInput" className="cdm-textarea corrector-textarea" maxLength={3000} rows={9} value={correctorInput} onChange={(event)=>{setCorrectorInput(event.target.value);setCorrectorOutput('');setCorrectorStatus('');}} placeholder="Type or paste a sentence or paragraph (up to 3,000 characters)." />
              </label>
              <p className="privacy-hint">Correction runs on this device. Optional local AI can be enabled in the Windows app.</p>
              <button className="primary-button corrector-button" type="button" onClick={handleCorrectQuery} disabled={isCorrecting}><span>{isCorrecting?'Correcting…':'Correct Spelling & Grammar'}</span><span aria-hidden="true">✧</span></button>
              <p className="status" role="status" aria-live="polite">{correctorStatus}</p>
              {correctorOutput && <section className="correction-result" aria-labelledby="corrected-query-title">
                <div className="correction-columns"><div className="correction-column"><h3>Original</h3><div className="correction-text">{correctorInput}</div></div>
                  <div className="correction-column"><h3 id="corrected-query-title">Corrected text</h3><div className="correction-text corrected-text">{renderCorrectionDiff(correctorInput.trim(),correctorOutput)}</div></div></div>
                <label className="field" htmlFor="edit-correction"><span>Edit corrected text before saving</span><textarea id="edit-correction" className="cdm-textarea" value={correctorOutput} maxLength={3000} onChange={e => setCorrectorOutput(e.target.value)} /></label>
                <div className="corrector-actions"><button className="action-button" type="button" onClick={() => {
                  try { const m = readMemory(); writeMemory({ ...m, examples: [...m.examples.filter(e => e.original.toLowerCase() !== correctorInput.trim().toLowerCase()), { original: correctorInput.trim(), corrected: correctorOutput.trim() }] }); setCorrectorStatus('Example saved on this device.'); } catch { setCorrectorStatus('Could not save the example.'); }
                }}>Save example</button><button className="action-button" type="button" onClick={handleCopyCorrectedQuery}>Copy</button><button className="action-button use-draft-button" type="button" onClick={handleUseCorrectedQuery}>Use in Draft</button></div>
              </section>}
            </section>
          </section>
        ) : null}

        <footer className="cdm-footer">L2 Online Mail Draft Creator <span>•</span> <a href="privacy.html" target="_blank" rel="noopener">Privacy policy</a></footer>
      </main>
    </>
  );
}
