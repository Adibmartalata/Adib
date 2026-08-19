import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  FileText, 
  Loader2, 
  Trash2, 
  Sparkles, 
  Download, 
  BrainCircuit, 
  Presentation, 
  X, 
  Share2, 
  Printer, 
  Smartphone,
  ExternalLink,
  BookOpen,
  Link as LinkIcon,
  FileType
} from 'lucide-react';

const apiKey = ""; // API Key injected by runtime

const App = () => {
  const [topic, setTopic] = useState('');
  const [sourceLink, setSourceLink] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [difficulty, setDifficulty] = useState('Sedang');
  const [questionCount, setQuestionCount] = useState(5);
  const [questionType, setQuestionType] = useState('Campuran');
  const [category, setCategory] = useState('Umum'); 
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('teks');
  const [activeView, setActiveView] = useState('soal'); 
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [copyStatus, setCopyStatus] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  // --- LOGIKA PWA & INSTALLER ---
  useEffect(() => {
    // 1. Inject Manifest PWA dynamically
    const manifest = {
      "name": "AI Exam Architect",
      "short_name": "Exam AI",
      "start_url": ".",
      "display": "standalone",
      "background_color": "#f8fafc",
      "theme_color": "#22c55e",
      "icons": [
        {
          "src": "https://cdn-icons-png.flaticon.com/512/201/201614.png",
          "sizes": "192x192",
          "type": "image/png"
        },
        {
          "src": "https://cdn-icons-png.flaticon.com/512/201/201614.png",
          "sizes": "512x512",
          "type": "image/png"
        }
      ]
    };
    
    const stringManifest = JSON.stringify(manifest);
    const blob = new Blob([stringManifest], {type: 'application/json'});
    const manifestURL = URL.createObjectURL(blob);
    
    let link = document.querySelector("link[rel='manifest']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'manifest';
      document.head.appendChild(link);
    }
    link.href = manifestURL;

    // 2. Catch Install Event
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = () => {
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt.userChoice.then((choiceResult) => {
        setInstallPrompt(null);
      });
    } else {
      setShowInstallHelp(true);
    }
  };

  const renderSafeContent = (content) => {
    if (content === null || content === undefined) return "";
    if (typeof content === 'string' || typeof content === 'number') return content;
    if (Array.isArray(content)) return content.join(", ");
    return String(content);
  };

  // Improved File Handler with Text Reading
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const newFilesPromises = files.map(file => {
      return new Promise((resolve) => {
        const isText = file.type === "text/plain" || file.name.endsWith('.txt') || file.name.endsWith('.md') || file.name.endsWith('.csv');
        
        let fileData = {
          id: crypto.randomUUID(),
          name: file.name,
          size: (file.size / 1024).toFixed(1) + ' KB',
          type: file.type,
          isPresentation: file.name.toLowerCase().endsWith('.ppt') || file.name.toLowerCase().endsWith('.pptx'),
          content: null
        };

        if (isText) {
          const reader = new FileReader();
          reader.onload = (event) => {
            fileData.content = event.target.result;
            resolve(fileData);
          };
          reader.readAsText(file);
        } else {
          resolve(fileData);
        }
      });
    });

    const newFiles = await Promise.all(newFilesPromises);
    setUploadedFiles(prev => [...prev, ...newFiles]);
  };

  const removeFile = (id) => {
    setUploadedFiles(prev => prev.filter(f => f.id !== id));
  };

  const handleShareApp = async () => {
    const url = window.location.href;
    const title = "AI Exam Architect";
    const text = "Buat soal ujian dan kisi-kisi otomatis dengan AI!";

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return; 
      } catch (err) {
        console.log('Share canceled');
      }
    }

    const textArea = document.createElement("textarea");
    textArea.value = url;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 3000);
    } catch (err) {
      alert("Gagal menyalin link.");
    }
    document.body.removeChild(textArea);
  };

  const generateQuiz = async () => {
    if (activeTab === 'teks' && !topic.trim()) {
      setError("Mohon masukkan topik atau materi terlebih dahulu.");
      return;
    }
    if (activeTab === 'link' && !sourceLink.trim()) {
      setError("Mohon masukkan link materi terlebih dahulu.");
      return;
    }
    if (activeTab === 'file' && uploadedFiles.length === 0) {
      setError("Mohon unggah setidaknya satu file materi.");
      return;
    }

    setLoading(true);
    setError(null);
    setQuestions(null);

    let userPromptPrefix = "";
    let tools = [];

    if (activeTab === 'link') {
      userPromptPrefix = `Analisis konten dari URL berikut secara mendalam dan buat soal: ${sourceLink}. `;
      tools = [{ "google_search": {} }];
    } else if (activeTab === 'file') {
      const fileSummaries = uploadedFiles.map(f => {
        if (f.content) return `File: ${f.name}\nIsi: ${f.content.substring(0, 10000)}...`; // Limit content length
        return `File: ${f.name} (Dokumen non-teks/biner)`;
      }).join('\n\n');
      
      const hasPPT = uploadedFiles.some(f => f.isPresentation);
      userPromptPrefix = `Berikut adalah data file yang diunggah pengguna:\n${fileSummaries}\n\n${hasPPT ? 'Termasuk file presentasi.' : ''} Jika isi file tidak terbaca (non-teks), gunakan pengetahuan Anda tentang topik yang tersirat dari nama file untuk menyusun soal ujian standar kurikulum Indonesia. `;
    } else {
      userPromptPrefix = `Gunakan materi teks berikut sebagai referensi utama: ${topic}. `;
    }

    // Tentukan jenis soal untuk prompt
    const requestedType = questionType === 'Campuran' 
      ? 'Campuran Proporsional (Pilihan Ganda Biasa, PG Kompleks, Benar/Salah, Uraian Singkat, Uraian Panjang, Menjodohkan)' 
      : questionType;

    const systemPrompt = `Anda adalah asisten ahli kurikulum pendidikan Indonesia.
    Tugas: Membuat paket soal ujian berkualitas tinggi DAN kisi-kisi soal (blueprint).
    KATEGORI: ${category}.
    GAYA SOAL: Jika Literasi/Numerasi, gunakan format AKM (Asesmen Kompetensi Minimum).
    JENIS SOAL: ${requestedType}.
    FORMAT JAWABAN: Harus JSON murni.
    
    PANDUAN JENIS SOAL:
    1. PG Biasa: 1 Jawaban benar.
    2. PG Kompleks: Lebih dari 1 jawaban benar (tandai di kunci).
    3. Menjodohkan: Buat opsi kolom A dan B di bagian soal atau options.
    4. Benar/Salah: Opsi hanya "Benar" dan "Salah".
    5. Uraian/Esai: Kosongkan field 'options'.

    STRUKTUR JSON:
    {
      "title": "Judul Ujian",
      "stimulus": "Teks stimulus panjang jika kategori Literasi/Numerasi (opsional)",
      "questions": [
        {
          "no": 1,
          "type": "Jenis (misal: PG Kompleks, Menjodohkan, dll)",
          "question": "teks soal",
          "options": ["A", "B", "C", "D"], // Untuk Esai biarkan array kosong [], untuk Benar/Salah isi ["Benar", "Salah"]
          "answer": "Jawaban Benar (Full Text)",
          "explanation": "Penjelasan logis",
          "learning_objective": "Tujuan Pembelajaran",
          "item_indicator": "Indikator Soal",
          "cognitive_level": "L1/L2/L3"
        }
      ],
      "blueprint": { "subject": "Mata Pelajaran", "topic": "Topik Utama" }
    }`;

    const userQuery = `${userPromptPrefix} Buatlah ${questionCount} soal dengan tingkat kesulitan ${difficulty}. Pastikan variasi jenis soal sesuai permintaan: ${requestedType}.`;

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: userQuery }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          tools: tools,
          generationConfig: { 
            responseMimeType: "application/json",
            temperature: 0.7
          }
        })
      });

      const result = await response.json();
      if (result.error) throw new Error(result.error.message);
      
      const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        setQuestions(JSON.parse(text));
        setActiveView('soal');
      } else {
        throw new Error("Tidak ada data yang dihasilkan.");
      }
    } catch (err) {
      setError(`Gagal menghasilkan soal: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    setShowExportMenu(false);
    setTimeout(() => window.print(), 300);
  };

  const downloadWordFile = () => {
    if (!questions) return;
    
    const header = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset='utf-8'><title>${questions.title}</title>
    <style>
      @page {
        size: A4;
        margin: 2.54cm;
        mso-page-orientation: portrait;
      }
      body { font-family: 'Times New Roman', serif; font-size: 12pt; }
      h1 { text-align: center; font-size: 14pt; font-weight: bold; margin-bottom: 20pt; text-transform: uppercase; }
      .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 12pt; font-size: 11pt; }
      .meta-table td { padding: 2pt; vertical-align: top; }
      .stimulus { border: 1px solid #000; padding: 10pt; margin-bottom: 15pt; background-color: #f0f0f0; font-style: italic; }
      .question-block { margin-bottom: 15pt; page-break-inside: avoid; }
      .options-table { width: 100%; margin-top: 5pt; margin-left: 15pt; }
      .options-table td { padding: 2pt; vertical-align: top; }
      table.kisi { width: 100%; border-collapse: collapse; margin-top: 20pt; }
      table.kisi th, table.kisi td { border: 1px solid #000; padding: 5pt; font-size: 10pt; }
      table.kisi th { background-color: #e0e0e0; font-weight: bold; text-align: center; }
    </style></head><body>`;
    
    let content = `
      <h1>${questions.title || 'PAKET SOAL UJIAN'}</h1>
      <table class="meta-table">
        <tr><td width="150">Mata Pelajaran</td><td>: ${renderSafeContent(questions.blueprint?.subject)}</td></tr>
        <tr><td>Topik</td><td>: ${renderSafeContent(questions.blueprint?.topic)}</td></tr>
        <tr><td>Kelas/Level</td><td>: ${difficulty}</td></tr>
      </table>
      <hr size="2" width="100%" align="center" style="margin-bottom: 20pt;">
    `;
    
    if (questions.stimulus) {
      content += `<div class='stimulus'><strong>STIMULUS:</strong><br/>${renderSafeContent(questions.stimulus)}</div>`;
    }

    questions.questions.forEach(q => {
      content += `<div class='question-block'>
        <div><strong>${q.no}. [${renderSafeContent(q.type || 'Soal')}]</strong> ${renderSafeContent(q.question)}</div>`;
        
      if (q.options && q.options.length > 0) {
        content += `<table class='options-table'>`;
        q.options.forEach((opt, idx) => {
          content += `<tr><td width="20">${String.fromCharCode(65+idx)}.</td><td>${renderSafeContent(opt)}</td></tr>`;
        });
        content += `</table>`;
      } else {
        // Space for essay answer
        content += `<br/><p><em>(Jawab di sini)</em>: _________________________________________________</p>`;
      }
      content += `</div>`;
    });

    content += `<br clear=all style='mso-special-character:line-break;page-break-before:always'>`;
    content += `<h1>KUNCI JAWABAN & KISI-KISI</h1>`;
    content += `<table class="kisi">
      <thead><tr><th>No</th><th>Jenis</th><th>Tujuan Pembelajaran</th><th>Indikator</th><th>Level</th><th>Kunci Jawaban</th></tr></thead><tbody>`;
      
    questions.questions.forEach(q => {
      content += `<tr>
        <td align="center">${q.no}</td>
        <td>${renderSafeContent(q.type)}</td>
        <td>${renderSafeContent(q.learning_objective)}</td>
        <td>${renderSafeContent(q.item_indicator)}</td>
        <td align="center">${renderSafeContent(q.cognitive_level)}</td>
        <td>${renderSafeContent(q.answer)}</td>
      </tr>`;
    });
    content += `</tbody></table></body></html>`;

    const blob = new Blob(['\ufeff', header + content], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(questions.title || 'Soal').replace(/\s+/g, '_')}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setCopyStatus('download');
    setTimeout(() => setCopyStatus(null), 3000);
    setShowExportMenu(false);
  };

  const copyToFormFormat = () => {
    if (!questions) return;
    let text = `${questions.title}\n\n`;
    questions.questions.forEach(q => {
      text += `${q.no}. [${q.type}] ${q.question}\n`;
      if (q.options && q.options.length > 0) {
        q.options.forEach((opt, idx) => text += `${String.fromCharCode(65+idx)}. ${opt}\n`);
      }
      text += `Kunci: ${q.answer}\n\n`;
    });

    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    
    setCopyStatus('form');
    setTimeout(() => setCopyStatus(null), 3000);
    setShowExportMenu(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 md:p-8 flex flex-col">
      <div className="max-w-6xl mx-auto flex-grow w-full relative">
        
        {/* TOP BAR */}
        <div className="absolute right-0 top-0 no-print flex gap-2">
          <button 
            onClick={handleShareApp}
            className="flex items-center gap-2 bg-white/80 backdrop-blur hover:bg-white text-slate-600 px-3 py-1.5 rounded-full text-[10px] font-bold shadow-sm transition-all border border-slate-200 active:scale-95"
          >
            {linkCopied ? <CheckCircle2 size={14} className="text-green-500" /> : <Share2 size={14} />}
            {linkCopied ? 'Tersalin' : 'Bagikan'}
          </button>
        </div>

        {/* HEADER */}
        <header className="mb-8 text-center no-print mt-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="inline-flex items-center justify-center p-4 bg-gradient-to-tr from-emerald-400 to-teal-500 text-white rounded-3xl mb-2 shadow-lg shadow-emerald-200">
              <BrainCircuit size={40} className="text-white drop-shadow-md" />
            </div>
            <h1 className="text-4xl font-black text-slate-800 tracking-tighter">AI Exam <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 to-teal-600">Architect</span></h1>
            <p className="text-slate-400 font-medium uppercase text-[10px] tracking-[0.3em]">Intelligent Assessment Generator</p>
            <p className="text-slate-300 font-bold text-[9px] mt-1 tracking-widest">BY BAHTIAR</p>
            
            <button 
              onClick={handleInstallClick}
              className={`mt-4 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all ${installPrompt ? 'bg-slate-900 text-white shadow-lg hover:scale-105' : 'bg-white text-slate-400 border border-slate-200 hover:bg-slate-50'}`}
            >
              <Smartphone size={14} />
              {installPrompt ? 'Install Aplikasi' : 'App Info'}
            </button>
          </div>
        </header>

        {showInstallHelp && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print" onClick={() => setShowInstallHelp(false)}>
            <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-black text-lg text-slate-800">Install Aplikasi</h3>
                <button onClick={() => setShowInstallHelp(false)} className="p-1 hover:bg-slate-100 rounded-full"><X size={20} /></button>
              </div>
              <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
                <p>Aplikasi ini berbasis web (PWA). Untuk menginstall:</p>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                  <div className="flex items-start gap-3">
                    <span className="bg-emerald-100 text-emerald-700 w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold mt-0.5">1</span>
                    <p>Buka di <strong>Chrome</strong> (Android/PC) atau <strong>Safari</strong> (iOS).</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="bg-emerald-100 text-emerald-700 w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold mt-0.5">2</span>
                    <p>Klik menu browser (titik tiga) & pilih <strong>"Add to Home Screen"</strong> atau "Install App".</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
          
          {/* CONTROL PANEL */}
          <div className="lg:col-span-4 space-y-6 no-print">
            <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
              
              {/* TABS */}
              <div className="flex bg-slate-50 p-1.5 m-4 rounded-2xl gap-1 border border-slate-100">
                {['teks', 'file', 'link'].map(tab => (
                  <button 
                    key={tab}
                    onClick={() => setActiveTab(tab)} 
                    className={`flex-1 py-2.5 text-[10px] font-black uppercase rounded-xl transition-all duration-300 ${activeTab === tab ? 'bg-white text-slate-800 shadow-sm ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    {tab === 'teks' && 'Teks Manual'}
                    {tab === 'file' && 'Upload File'}
                    {tab === 'link' && 'Link URL'}
                  </button>
                ))}
              </div>

              <div className="px-6 pb-6 space-y-5">
                {activeTab === 'teks' && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-left-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-1 flex items-center gap-1"><BookOpen size={12}/> Materi Pembelajaran</label>
                    <textarea 
                      className="w-full p-4 rounded-2xl border border-slate-200 text-sm h-32 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-slate-50 resize-none transition-all placeholder:text-slate-300" 
                      placeholder="Tempel materi, ringkasan bab, atau topik spesifik di sini..." 
                      value={topic} 
                      onChange={e => setTopic(e.target.value)} 
                    />
                  </div>
                )}
                
                {activeTab === 'file' && (
                  <div className="space-y-3 animate-in fade-in slide-in-from-left-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-1 flex items-center gap-1"><FileType size={12}/> Dokumen Referensi</label>
                    <div className="border-2 border-dashed border-slate-200 p-6 rounded-2xl text-center bg-slate-50/50 relative hover:bg-emerald-50/30 hover:border-emerald-200 transition-all group cursor-pointer">
                      <input type="file" multiple accept=".pdf,.docx,.txt,.ppt,.pptx,.md" className="absolute inset-0 opacity-0 cursor-pointer z-10" onChange={handleFileUpload} />
                      <div className="flex flex-col items-center gap-2 group-hover:scale-105 transition-transform">
                        <div className="p-3 bg-white rounded-full shadow-sm text-emerald-500">
                          <Presentation size={20} />
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-bold text-slate-700">Klik untuk Upload</p>
                          <p className="text-[9px] text-slate-400">PDF, DOCX, TXT, PPT</p>
                        </div>
                      </div>
                    </div>
                    {uploadedFiles.length > 0 && (
                      <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                        {uploadedFiles.map(file => (
                          <div key={file.id} className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-100 shadow-sm">
                            <div className="flex items-center gap-3 overflow-hidden">
                              <div className={`p-1.5 rounded-lg ${file.isPresentation ? 'bg-orange-50 text-orange-500' : 'bg-blue-50 text-blue-500'}`}>
                                {file.isPresentation ? <Presentation size={14} /> : <FileText size={14} />}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold truncate text-slate-700">{file.name}</p>
                                <p className="text-[9px] text-slate-400">{file.size} • {file.content ? 'Teks Terbaca' : 'Mode Topik'}</p>
                              </div>
                            </div>
                            <button onClick={() => removeFile(file.id)} className="text-slate-300 hover:text-rose-500 p-1 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'link' && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-left-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-1 flex items-center gap-1"><LinkIcon size={12}/> URL Sumber</label>
                    <div className="relative">
                      <input 
                        type="url" 
                        className="w-full pl-10 pr-4 py-4 rounded-2xl border border-slate-200 text-sm focus:border-rose-400 focus:ring-4 focus:ring-rose-400/10 outline-none bg-slate-50" 
                        placeholder="https://wikipedia.org/wiki/..." 
                        value={sourceLink} 
                        onChange={e => setSourceLink(e.target.value)} 
                      />
                      <ExternalLink className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                    </div>
                    <p className="text-[9px] text-slate-400 ml-1">*AI akan melakukan browsing konten link tersebut.</p>
                  </div>
                )}
                
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold uppercase text-slate-400 ml-1">Kategori</label>
                      <div className="relative">
                        <select value={category} onChange={e=>setCategory(e.target.value)} className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 appearance-none focus:bg-white focus:border-indigo-400 outline-none transition-all">
                          <option>Umum</option>
                          <option>Literasi (AKM)</option>
                          <option>Numerasi (AKM)</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold uppercase text-slate-400 ml-1">Tipe Soal</label>
                      <select value={questionType} onChange={e=>setQuestionType(e.target.value)} className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 appearance-none focus:bg-white focus:border-indigo-400 outline-none transition-all">
                        <option value="Campuran">Campuran (Semua)</option>
                        <option value="Pilihan Ganda">Pilihan Ganda Biasa</option>
                        <option value="Pilihan Ganda Kompleks">Pilihan Ganda Kompleks</option>
                        <option value="Benar/Salah">Benar / Salah</option>
                        <option value="Isian Singkat">Uraian Singkat</option>
                        <option value="Uraian Panjang">Uraian Panjang (Esai)</option>
                        <option value="Menjodohkan">Menjodohkan</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold uppercase text-slate-400 ml-1">Jumlah</label>
                      <input type="number" min="1" max="50" value={questionCount} onChange={e=>setQuestionCount(e.target.value)} className="w-full p-2.5 rounded-xl border border-slate-200 font-bold text-xs bg-slate-50 text-center focus:bg-white focus:border-indigo-400 outline-none" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold uppercase text-slate-400 ml-1">Level</label>
                      <select value={difficulty} onChange={e=>setDifficulty(e.target.value)} className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 appearance-none focus:bg-white focus:border-indigo-400 outline-none">
                        <option>Mudah</option>
                        <option>Sedang</option>
                        <option>Sulit (HOTS)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={generateQuiz} 
                  disabled={loading} 
                  className="w-full py-4 bg-slate-900 hover:bg-emerald-600 text-white font-black rounded-2xl flex items-center justify-center gap-2 shadow-lg hover:shadow-emerald-500/20 transition-all active:scale-95 disabled:opacity-70 disabled:scale-100 mt-2"
                >
                  {loading ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} className="text-yellow-300" />}
                  {loading ? 'MERACIK SOAL...' : 'GENERATE SEKARANG'}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-[11px] font-bold flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2">
                <X size={16} className="mt-0.5 shrink-0" /> 
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* RESULTS DISPLAY */}
          <div className="lg:col-span-8">
            {questions ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700">
                
                {/* TOOLBAR */}
                <div className="flex flex-col sm:flex-row justify-between items-center no-print bg-white p-2 rounded-2xl shadow-sm border border-slate-200 gap-2">
                  <div className="flex gap-1 p-1 bg-slate-50 rounded-xl w-full sm:w-auto">
                    <button onClick={() => setActiveView('soal')} className={`flex-1 sm:flex-none px-6 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${activeView === 'soal' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}>Soal Ujian</button>
                    <button onClick={() => setActiveView('kisi-kisi')} className={`flex-1 sm:flex-none px-6 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${activeView === 'kisi-kisi' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}>Blueprint</button>
                  </div>
                  
                  <div className="relative w-full sm:w-auto">
                    <button onClick={() => setShowExportMenu(!showExportMenu)} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-900 text-white px-6 py-2.5 rounded-xl text-[11px] font-black hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10">
                      <Download size={14} /> EKSPOR DOKUMEN
                    </button>
                    
                    {showExportMenu && (
                      <div className="absolute right-0 top-full mt-2 w-full sm:w-64 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden py-1 animate-in fade-in zoom-in-95 duration-200 origin-top-right">
                        <button onClick={handlePrint} className="w-full flex items-center gap-3 px-5 py-3.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition-colors border-b border-slate-50">
                          <Printer size={16} className="text-indigo-500" /> Cetak PDF
                        </button>
                        <button onClick={downloadWordFile} className="w-full flex items-center gap-3 px-5 py-3.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition-colors border-b border-slate-50">
                          <FileText size={16} className="text-blue-500" /> Download Word (.doc)
                        </button>
                        <button onClick={copyToFormFormat} className="w-full flex items-center gap-3 px-5 py-3.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition-colors">
                          <CheckCircle2 size={16} className="text-emerald-500" /> Salin untuk G-Form
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* NOTIFICATION TOAST */}
                {copyStatus && (
                  <div className={`no-print ${copyStatus === 'download' ? 'bg-blue-600' : 'bg-emerald-600'} text-white p-3 rounded-2xl text-[11px] font-bold flex items-center justify-center gap-2 animate-bounce shadow-lg`}>
                    <CheckCircle2 size={16} /> 
                    {copyStatus === 'download' ? 'Dokumen Word sedang diunduh...' : 'Format tersalin ke clipboard!'}
                  </div>
                )}

                {/* PAPER VIEW */}
                <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-200 min-h-[600px] relative overflow-hidden" id="print-area">
                  <div className="h-2 w-full bg-gradient-to-r from-emerald-400 via-teal-500 to-indigo-500"></div>
                  
                  <div className="p-8 md:p-16">
                    <div className="text-center border-b-2 border-slate-900 pb-8 mb-10">
                      <h2 className="text-3xl font-black uppercase tracking-tight text-slate-900 mb-2">{renderSafeContent(questions.title)}</h2>
                      <div className="flex flex-wrap justify-center gap-4 text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-4">
                        <span className="bg-slate-100 px-3 py-1 rounded-full">Mapel: {questions.blueprint?.subject || '-'}</span>
                        <span className="bg-slate-100 px-3 py-1 rounded-full">Topik: {questions.blueprint?.topic || '-'}</span>
                        {category !== 'Umum' && <span className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full">{category}</span>}
                      </div>
                    </div>

                    {activeView === 'soal' ? (
                      <div className="space-y-8">
                        {questions.stimulus && (
                          <div className="p-6 bg-slate-50 rounded-2xl border-l-4 border-slate-300 text-sm leading-7 font-serif text-slate-700 relative">
                            <span className="absolute -top-3 left-4 bg-slate-200 text-slate-600 text-[9px] font-black px-2 py-0.5 rounded uppercase">Stimulus</span>
                            {renderSafeContent(questions.stimulus)}
                          </div>
                        )}
                        
                        <div className="space-y-8">
                          {questions.questions.map((q, i) => (
                            <div key={i} className="group break-inside-avoid">
                              <div className="flex gap-4">
                                <span className="w-8 h-8 shrink-0 rounded-lg bg-slate-900 text-white flex items-center justify-center font-black text-xs shadow-md shadow-slate-900/20">{q.no}</span>
                                <div className="space-y-3 w-full">
                                  <div className="flex justify-between items-start">
                                    <p className="font-bold text-slate-800 text-base leading-relaxed">{renderSafeContent(q.question)}</p>
                                    <span className="ml-2 px-2 py-1 bg-slate-100 text-slate-500 text-[9px] rounded uppercase font-bold whitespace-nowrap">{q.type || 'Soal'}</span>
                                  </div>
                                  
                                  {q.options && q.options.length > 0 ? (
                                    <div className={`grid gap-3 mt-2 ${q.type?.toLowerCase().includes('esai') || q.type?.toLowerCase().includes('uraian') ? 'hidden' : 'grid-cols-1 md:grid-cols-2'}`}>
                                      {q.options.map((opt, idx) => (
                                        <div key={idx} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:border-slate-300 hover:bg-slate-50 transition-all text-sm group-hover:bg-slate-50/50">
                                          <span className="w-5 h-5 shrink-0 rounded bg-white border border-slate-200 flex items-center justify-center font-bold text-[10px] shadow-sm text-slate-500">{String.fromCharCode(65+idx)}</span>
                                          <span className="text-slate-600">{renderSafeContent(opt)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    // Placeholder area untuk esai/uraian jika tidak ada options
                                    <div className="mt-4 p-4 border-b border-slate-300 border-dashed bg-slate-50/50 h-24 text-slate-400 text-xs italic">
                                      Area jawaban peserta didik...
                                    </div>
                                  )}

                                  <div className="no-print mt-4 pt-3 border-t border-dashed border-slate-200 opacity-60 group-hover:opacity-100 transition-opacity">
                                    <div className="flex items-center gap-2 text-[10px] font-black text-emerald-600 uppercase mb-1">
                                      <CheckCircle2 size={12} /> Jawaban: {renderSafeContent(q.answer)}
                                    </div>
                                    <p className="text-[11px] text-slate-400 italic leading-snug">{renderSafeContent(q.explanation)}</p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b-2 border-slate-800">
                              <th className="p-3 text-[10px] font-black uppercase text-slate-900 tracking-wider">No</th>
                              <th className="p-3 text-[10px] font-black uppercase text-slate-900 tracking-wider">Jenis</th>
                              <th className="p-3 text-[10px] font-black uppercase text-slate-900 tracking-wider">Kompetensi / Tujuan</th>
                              <th className="p-3 text-[10px] font-black uppercase text-slate-900 tracking-wider">Indikator Soal</th>
                              <th className="p-3 text-[10px] font-black uppercase text-slate-900 tracking-wider text-center">Level</th>
                              <th className="p-3 text-[10px] font-black uppercase text-slate-900 tracking-wider">Kunci</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {questions.questions.map((q, i) => (
                              <tr key={i} className="hover:bg-slate-50">
                                <td className="p-3 font-bold text-center">{q.no}</td>
                                <td className="p-3 font-medium text-slate-500">{renderSafeContent(q.type || '-')}</td>
                                <td className="p-3 text-slate-600">{renderSafeContent(q.learning_objective)}</td>
                                <td className="p-3 text-slate-600">{renderSafeContent(q.item_indicator)}</td>
                                <td className="p-3 text-center font-bold text-slate-500 bg-slate-50 rounded">{renderSafeContent(q.cognitive_level)}</td>
                                <td className="p-3 font-bold text-emerald-600">{renderSafeContent(q.answer)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-12 text-center text-slate-300 border-2 border-dashed border-slate-200 rounded-3xl min-h-[400px]">
                <div className="bg-slate-50 p-6 rounded-full mb-4 animate-pulse">
                  <BrainCircuit size={64} className="text-slate-200" />
                </div>
                <h3 className="text-lg font-bold text-slate-400">Belum ada soal dibuat</h3>
                <p className="max-w-xs mx-auto mt-2 text-sm">Isi parameter di panel kiri dan klik tombol Generate untuk memulai AI.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
