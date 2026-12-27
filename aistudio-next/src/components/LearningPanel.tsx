import { useEffect, useState } from 'react';
import { readMemory, validateMemory, writeMemory } from '../services/correctionMemory';
import type { Memory } from '../services/correctionMemory';

export function LearningPanel() {
  const [memory, setMemory] = useState<Memory>(readMemory);
  const [original, setOriginal] = useState('');
  const [corrected, setCorrected] = useState('');
  const [word, setWord] = useState('');
  const [status, setStatus] = useState('');
  const [models, setModels] = useState<string[] | null>(null);
  const [checking, setChecking] = useState(false);
  const desktop = !!window.l2Desktop;
  useEffect(() => {
    const sync = () => setMemory(readMemory());
    window.addEventListener('l2-memory-changed', sync);
    return () => window.removeEventListener('l2-memory-changed', sync);
  }, []);
  function save(next: Memory, message: string) {
    try { writeMemory(next); setMemory(readMemory()); setStatus(message); }
    catch { setStatus('Could not save on this device. Check browser storage settings.'); }
  }
  function addExample() {
    if (!original.trim() || !corrected.trim()) { setStatus('Enter both versions of the sentence.'); return; }
    const next = { ...memory, examples: [...memory.examples.filter(e => e.original.toLowerCase() !== original.trim().toLowerCase()),
      { original: original.trim(), corrected: corrected.trim() }] };
    save(next, 'Example saved on this device.');
    setOriginal(''); setCorrected('');
  }
  function exportMemory() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(memory, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'l2-correction-examples.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importMemory(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('File too large');
      const incoming = validateMemory(JSON.parse(await file.text()));
      // Import examples and words only. Model settings remain local.
      const examples = [...memory.examples];
      for (const e of incoming.examples) {
        const index = examples.findIndex(x => x.original.toLowerCase() === e.original.toLowerCase());
        if (index < 0) examples.push(e); else examples[index] = e;
      }
      save({ ...memory, examples, words: [...new Set([...memory.words, ...incoming.words])] }, 'Examples and words imported.');
    } catch { setStatus('Could not read that learning file.'); }
  }
  async function checkModel() {
    if (!window.l2Desktop) return;
    setChecking(true);
    try {
      const result = await window.l2Desktop.status();
      setModels(result.available ? result.models : []);
      setStatus(result.available ? 'Local AI is running.' : 'Local AI could not be reached. Start Ollama and try again.');
    } catch { setModels([]); setStatus('Local AI could not be reached.'); }
    finally { setChecking(false); }
  }
  return <section className="secondary-screen learning-screen">
    <section className="glass-panel info-panel">
      <p className="eyebrow">ON THIS DEVICE</p><h2>Teach the corrector</h2>
      <p>Save examples of wording you want to reuse. Matching sentences and phrases will use your correction. Examples stay in this browser or app.</p>
      <div className="field"><label htmlFor="learn-original">Original sentence</label><textarea id="learn-original" className="cdm-textarea" maxLength={3000} value={original} onChange={e => setOriginal(e.target.value)} /></div>
      <div className="field"><label htmlFor="learn-corrected">Corrected sentence</label><textarea id="learn-corrected" className="cdm-textarea" maxLength={3000} value={corrected} onChange={e => setCorrected(e.target.value)} /></div>
      <button className="action-button" onClick={addExample}>Save example</button>
      {memory.examples.length > 0 && <details><summary>Saved examples ({memory.examples.length})</summary>
        {memory.examples.map((e,i) => <div className="learning-entry" key={i}><span>{e.original} → {e.corrected}</span><button className="action-button" onClick={() => save({ ...memory, examples: memory.examples.filter((_,j) => j !== i) }, 'Example removed.')}>Remove</button></div>)}
      </details>}
      <div className="field"><label htmlFor="learn-word">Add a word or product name</label><input id="learn-word" className="cdm-input" value={word} maxLength={40} onChange={e => setWord(e.target.value)} /></div>
      <button className="action-button" onClick={() => {
        const w = word.trim();
        if (!/^[a-zA-Z'-]{2,40}$/.test(w)) { setStatus('Enter one word using letters, apostrophes or hyphens.'); return; }
        save({ ...memory, words: [...new Set([...memory.words, w])] }, 'Word saved.'); setWord('');
      }}>Add word</button>
      {memory.words.length > 0 && <details><summary>Saved words ({memory.words.length})</summary>
        {memory.words.map(w => <div className="learning-entry" key={w}><span>{w}</span><button className="action-button" onClick={() => save({ ...memory, words: memory.words.filter(x => x !== w) }, 'Word removed.')}>Remove</button></div>)}
      </details>}
      <div className="corrector-actions"><button className="action-button" onClick={exportMemory}>Export learning file</button>
        <label className="action-button file-button">Import learning file<input type="file" accept=".json,application/json" onChange={e => { void importMemory(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label></div>
      <p className="status" role="status">{status}</p>
    </section>
    <section className="glass-panel info-panel"><p className="eyebrow">OPTIONAL</p><h2>Local AI on Windows</h2>
      {desktop ? <>
        <p>Connect to Ollama on this computer for more flexible sentence rewriting and suggested steps. Install Ollama and download a model first.</p>
        <button className="action-button" disabled={checking} onClick={checkModel}>{checking ? 'Checking…' : 'Check local AI'}</button>
        {models && models.length > 0 && <div className="field"><label htmlFor="local-model">Installed model</label>
          <select id="local-model" className="cdm-select" value={memory.model} onChange={e => save({ ...memory, model: e.target.value }, 'Model selected.')}>
            {!models.includes(memory.model) && <option value={memory.model}>{memory.model} (not installed)</option>}
            {models.map(m => <option key={m} value={m}>{m}</option>)}
          </select></div>}
        <label className="switch-label"><input type="checkbox" checked={memory.useModel} onChange={e => save({ ...memory, useModel: e.target.checked }, 'Local AI setting saved.')} /> Use local AI</label>
      </> : <p>The website uses the built-in corrector in your browser. The Windows app can also connect to an optional local Ollama model.</p>}
    </section>
  </section>;
}

