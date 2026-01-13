
import React, { useState, useEffect } from 'react';
import { ProcessStep, ReorgResponse, AnalysisCase, ReorgIdea } from './types';
import { calculateMetrics } from './utils/ieCalculations';
import { analyzeLayout, analyzeWorkVideo, generateReorgSuggestions } from './services/geminiService';
import PitchDiagram from './components/PitchDiagram';
import MetricCard from './components/MetricCard';

const STORAGE_KEYS = {
  CURRENT_STEPS: 'harness_steps',
  CURRENT_LAYOUT: 'harness_layout',
  CURRENT_REORG: 'harness_reorg',
  CURRENT_TARGET: 'harness_target',
  SAVED_CASES: 'harness_saved_cases'
};

const App: React.FC = () => {
  const [steps, setSteps] = useState<ProcessStep[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_STEPS);
    return saved ? JSON.parse(saved) : [];
  });
  const [layoutImage, setLayoutImage] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEYS.CURRENT_LAYOUT);
  });
  const [reorgData, setReorgData] = useState<ReorgResponse | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_REORG);
    return saved ? JSON.parse(saved) : null;
  });
  const [targetDailyOutput, setTargetDailyOutput] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_TARGET);
    return saved ? Number(saved) : 500;
  });
  const [savedCases, setSavedCases] = useState<AnalysisCase[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SAVED_CASES);
    return saved ? JSON.parse(saved) : [];
  });

  const [caseName, setCaseName] = useState("");
  const [isAnalyzingLayout, setIsAnalyzingLayout] = useState(false);
  const [isAnalyzingVideo, setIsAnalyzingVideo] = useState<string | null>(null);
  const [isGeneratingIdeas, setIsGeneratingIdeas] = useState(false);
  const [showCaseList, setShowCaseList] = useState(false);
  const [selectedIdeaIndex, setSelectedIdeaIndex] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CURRENT_STEPS, JSON.stringify(steps));
    localStorage.setItem(STORAGE_KEYS.CURRENT_LAYOUT, layoutImage || "");
    localStorage.setItem(STORAGE_KEYS.CURRENT_REORG, JSON.stringify(reorgData));
    localStorage.setItem(STORAGE_KEYS.CURRENT_TARGET, targetDailyOutput.toString());
  }, [steps, layoutImage, reorgData, targetDailyOutput]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SAVED_CASES, JSON.stringify(savedCases));
  }, [savedCases]);

  const metrics = calculateMetrics(steps, targetDailyOutput);

  const handleLayoutUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      setLayoutImage(base64);
      setIsAnalyzingLayout(true);
      try {
        const analyzedSteps = await analyzeLayout(base64.split(',')[1]);
        setSteps(analyzedSteps);
      } catch (error) {
        console.error("Layout analysis failed", error);
        alert("레이아웃 분석에 실패했습니다.");
      } finally {
        setIsAnalyzingLayout(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVideoUpload = async (stepId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const step = steps.find(s => s.id === stepId);
    if (!step) return;
    setIsAnalyzingVideo(stepId);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      try {
        const result = await analyzeWorkVideo(base64, step.name);
        setSteps(prev => prev.map(s => s.id === stepId ? { ...s, cycleTime: result.time, analysis: result.feedback } : s));
      } catch (error) {
        console.error("Video analysis failed", error);
      } finally {
        setIsAnalyzingVideo(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const generateIdeas = async () => {
    if (steps.length === 0) return;
    setIsGeneratingIdeas(true);
    setSelectedIdeaIndex(null);
    try {
      const data = await generateReorgSuggestions(steps, metrics);
      setReorgData(data);
      if (data && data.ideas.length > 0) {
        setSelectedIdeaIndex(data.ideas.length - 1); // Select best proposal by default
      }
    } catch (error) {
      console.error("Idea generation failed", error);
    } finally {
      setIsGeneratingIdeas(false);
    }
  };

  const moveStep = (index: number, direction: 'up' | 'down') => {
    const newSteps = [...steps];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newSteps.length) return;
    [newSteps[index], newSteps[targetIndex]] = [newSteps[targetIndex], newSteps[index]];
    setSteps(newSteps);
  };

  const removeStep = (id: string) => {
    if (confirm('삭제하시겠습니까?')) setSteps(steps.filter(s => s.id !== id));
  };

  const saveCurrentCase = () => {
    const name = prompt("이름 입력:", caseName || `분석_${new Date().toLocaleString()}`);
    if (!name) return;
    const newCase: AnalysisCase = { id: Date.now().toString(), name, timestamp: Date.now(), steps, layoutImage, reorgData, targetDailyOutput };
    setSavedCases(prev => [newCase, ...prev]);
    setCaseName(name);
    alert("저장되었습니다.");
  };

  const loadCase = (c: AnalysisCase) => {
    if (confirm(`'${c.name}' 자료를 불러오시겠습니까?`)) {
      setSteps(c.steps);
      setLayoutImage(c.layoutImage);
      setReorgData(c.reorgData);
      setTargetDailyOutput(c.targetDailyOutput);
      setCaseName(c.name);
      setShowCaseList(false);
      setSelectedIdeaIndex(c.reorgData?.ideas.length ? c.reorgData.ideas.length - 1 : null);
    }
  };

  const deleteCase = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('삭제하시겠습니까?')) setSavedCases(prev => prev.filter(c => c.id !== id));
  };

  const resetAllData = () => {
    if (confirm('초기화하시겠습니까?')) {
      setSteps([]); setLayoutImage(null); setReorgData(null); setTargetDailyOutput(500); setCaseName("");
    }
  };

  const selectedIdea = selectedIdeaIndex !== null && reorgData ? reorgData.ideas[selectedIdeaIndex] : null;

  return (
    <div className="min-h-screen bg-slate-50 pb-20 font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 px-6 py-4 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 w-10 h-10 rounded-lg flex items-center justify-center text-white">
            <i className="fa-solid fa-microchip text-xl"></i>
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight">Harness AI Optimizer</h1>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-none">AI 기반 하네스 조립 라인 최적화</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            <label className="text-xs font-bold text-slate-500">목표:</label>
            <input type="number" value={targetDailyOutput} onChange={(e) => setTargetDailyOutput(Number(e.target.value))} className="w-16 bg-transparent border-none focus:outline-none text-sm font-bold text-blue-600 text-center" />
          </div>
          <button onClick={() => setShowCaseList(!showCaseList)} className="text-xs font-bold text-slate-600 px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-2">
            <i className="fa-solid fa-folder-open"></i> 자료 관리 ({savedCases.length})
          </button>
          <button onClick={saveCurrentCase} className="text-xs font-bold text-white px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-2">
            <i className="fa-solid fa-floppy-disk"></i> 저장
          </button>
          <button onClick={resetAllData} className="text-xs font-bold text-rose-500 hover:text-rose-600 px-3 py-2 bg-rose-50 rounded-lg transition-colors">초기화</button>
        </div>
      </header>

      {showCaseList && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h2 className="font-bold text-slate-800 flex items-center gap-2"><i className="fa-solid fa-folder-tree text-blue-500"></i> 저장된 자료 목록</h2>
              <button onClick={() => setShowCaseList(false)} className="text-slate-400 hover:text-slate-600 p-2"><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="max-h-[400px] overflow-y-auto p-4 space-y-2">
              {savedCases.length > 0 ? savedCases.map(c => (
                <div key={c.id} onClick={() => loadCase(c)} className="p-4 bg-white border border-slate-100 rounded-xl hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400"><i className="fa-solid fa-file-invoice"></i></div>
                    <div><h4 className="font-bold text-slate-700 text-sm">{c.name}</h4><p className="text-[10px] text-slate-400">{new Date(c.timestamp).toLocaleString()}</p></div>
                  </div>
                  <button onClick={(e) => deleteCase(c.id, e)} className="p-2 text-slate-300 hover:text-rose-500"><i className="fa-solid fa-trash-can"></i></button>
                </div>
              )) : <div className="text-center py-12 text-slate-400">저장된 자료가 없습니다.</div>}
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto p-6 space-y-8">
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <MetricCard label="라인 효율 (LOB)" value={metrics.lob.toFixed(1)} unit="%" icon="fa-scale-balanced" color="bg-indigo-600" />
          <MetricCard label="시간당 생산 (UPH)" value={metrics.uph} unit="pcs/h" icon="fa-bolt-lightning" color="bg-amber-500" />
          <MetricCard label="택트 타임 (Takt)" value={metrics.taktTime} unit="sec" icon="fa-hourglass-half" color="bg-emerald-500" />
          <MetricCard label="최대 병목 시간" value={metrics.bottleneck} unit="sec" icon="fa-triangle-exclamation" color="bg-rose-500" />
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-8">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h2 className="font-bold text-slate-800 flex items-center gap-2"><i className="fa-solid fa-map text-blue-500"></i> 현장 레이아웃</h2>
                <label className="text-[11px] px-3 py-1.5 bg-blue-600 text-white rounded-full font-bold cursor-pointer shadow-sm">업로드<input type="file" className="hidden" accept="image/*" onChange={handleLayoutUpload} /></label>
              </div>
              <div className="p-5">
                <div className="bg-slate-50 min-h-[220px] flex items-center justify-center border-2 border-dashed border-slate-200 rounded-xl relative overflow-hidden">
                  {isAnalyzingLayout && <div className="absolute inset-0 z-20 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4"></div><p className="text-sm font-bold text-slate-700">분석 중...</p></div>}
                  {layoutImage ? <img src={layoutImage} alt="Layout" className="max-w-full h-auto rounded-lg" /> : <div className="text-center p-6 text-slate-400 text-sm font-medium">레이아웃 이미지를 올려주세요</div>}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50/50">
                <h2 className="font-bold text-slate-800 flex items-center gap-2"><i className="fa-solid fa-table-columns text-purple-500"></i> 시뮬레이션 비교</h2>
              </div>
              <div className="p-4 overflow-hidden"><table className="w-full text-xs"><thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100"><tr><th className="px-3 py-3 text-left">구분</th><th className="px-3 py-3 text-center">LOB</th><th className="px-3 py-3 text-center">UPH</th></tr></thead><tbody className="divide-y divide-slate-50 text-slate-700"><tr><td className="px-3 py-3 font-bold">현재</td><td className="px-3 py-3 text-center text-slate-400">{metrics.lob.toFixed(1)}%</td><td className="px-3 py-3 text-center text-slate-400">{metrics.uph}</td></tr>{reorgData?.ideas.map((idea, i) => (<tr key={i} className={i === selectedIdeaIndex ? "bg-blue-50" : ""} onClick={() => setSelectedIdeaIndex(i)}><td className="px-3 py-3 font-bold cursor-pointer">{idea.title}</td><td className="px-3 py-3 text-center font-bold text-blue-600">{idea.lob}%</td><td className="px-3 py-3 text-center font-bold text-amber-600">{idea.uph}</td></tr>))}</tbody></table></div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-8">
            <PitchDiagram steps={steps} taktTime={metrics.taktTime} />

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h2 className="font-bold text-slate-800 flex items-center gap-2"><i className="fa-solid fa-list-check text-blue-500"></i> 공정별 분석 및 시간 기록</h2>
                <div className="text-[11px] font-bold text-slate-400 bg-white px-3 py-1 rounded-full border border-slate-100">총 {steps.length}개 공정</div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase text-[11px] font-black"><tr><th className="px-6 py-4">순서</th><th className="px-6 py-4">공정명</th><th className="px-6 py-4">인원수</th><th className="px-6 py-4">사이클 타임</th><th className="px-6 py-4 text-center">동영상 분석</th><th className="px-6 py-4 text-center">작업</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {steps.length > 0 ? steps.map((step, idx) => (
                      <tr key={step.id} className="hover:bg-slate-50/80 group">
                        <td className="px-6 py-4 text-center font-bold text-slate-400 text-xs">{idx + 1}</td>
                        <td className="px-6 py-4 font-bold text-slate-700"><input type="text" value={step.name} onChange={(e) => setSteps(prev => prev.map(s => s.id === step.id ? { ...s, name: e.target.value } : s))} className="bg-transparent border-none focus:outline-none w-full" /></td>
                        <td className="px-6 py-4"><input type="number" value={step.workerCount} onChange={(e) => setSteps(prev => prev.map(s => s.id === step.id ? { ...s, workerCount: Math.max(1, Number(e.target.value)) } : s))} className="w-14 px-2 py-1 bg-white border border-slate-200 rounded text-center font-bold text-blue-600 outline-none" /></td>
                        <td className="px-6 py-4"><div className="flex items-center gap-2"><input type="number" step="0.1" value={step.cycleTime} onChange={(e) => setSteps(prev => prev.map(s => s.id === step.id ? { ...s, cycleTime: Math.max(0, Number(e.target.value)) } : s))} className={`w-20 px-2 py-1 bg-white border border-slate-200 rounded text-right font-bold tabular-nums focus:ring-1 focus:ring-blue-500 outline-none ${step.cycleTime/step.workerCount > metrics.bottleneck * 0.95 ? 'text-rose-600' : 'text-slate-800'}`} /><span className="text-xs text-slate-400 font-medium">sec</span></div></td>
                        <td className="px-6 py-4 text-center"><label className="cursor-pointer w-10 h-10 rounded-xl flex items-center justify-center border mx-auto bg-white border-slate-100 text-slate-500 hover:border-blue-400 hover:text-blue-500 transition-all shadow-sm"><i className="fa-solid fa-video"></i><input type="file" className="hidden" accept="video/*" onChange={(e) => handleVideoUpload(step.id, e)} disabled={isAnalyzingVideo === step.id} /></label></td>
                        <td className="px-6 py-4 text-center"><button onClick={() => removeStep(step.id)} className="text-slate-300 hover:text-rose-500 p-2"><i className="fa-solid fa-trash-can text-xs"></i></button></td>
                      </tr>
                    )) : <tr><td colSpan={6} className="px-6 py-16 text-center text-slate-400 font-medium">분석된 공정이 없습니다.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-indigo-50/30">
                <h2 className="font-bold text-slate-800 flex items-center gap-2"><i className="fa-solid fa-wand-magic-sparkles text-indigo-500"></i> AI 기반 공정 재편성 제안</h2>
                <button onClick={generateIdeas} disabled={isGeneratingIdeas || steps.length === 0} className="text-xs px-4 py-2 bg-indigo-600 text-white rounded-full font-bold disabled:opacity-50 shadow-md">
                  {isGeneratingIdeas ? '분석 중...' : '최적화 아이디어 생성'}
                </button>
              </div>
              <div className="p-6">
                {reorgData ? (
                  <div className="space-y-8">
                    <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100"><h3 className="text-xs font-black text-indigo-600 uppercase mb-2">현상 분석 요약</h3><p className="text-sm text-slate-700 leading-relaxed font-medium">{reorgData.summary}</p></div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {reorgData.ideas.map((idea, idx) => (
                        <div key={idx} onClick={() => setSelectedIdeaIndex(idx)} className={`p-4 rounded-xl border cursor-pointer transition-all ${selectedIdeaIndex === idx ? 'bg-white border-indigo-500 ring-2 ring-indigo-100 shadow-md' : 'bg-slate-50 border-slate-100 opacity-70 hover:opacity-100'}`}>
                          <h4 className="font-bold text-slate-800 text-sm mb-1">{idea.title}</h4>
                          <div className="flex justify-between items-center"><span className="text-xs text-indigo-600 font-bold">LOB {idea.lob}%</span><span className="text-[10px] text-slate-400 font-bold">{idea.workers}명</span></div>
                        </div>
                      ))}
                    </div>

                    {selectedIdea && (
                      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <h3 className="font-black text-slate-800 flex items-center gap-2">
                            <i className="fa-solid fa-star text-amber-500"></i>
                            베스트 공정 제안 ({selectedIdea.title})
                          </h3>
                          <div className="flex gap-4">
                            <div className="text-center"><p className="text-[9px] font-bold text-slate-400">병목 시간</p><p className="text-xs font-black text-rose-500">{selectedIdea.bottleneck}</p></div>
                            <div className="text-center"><p className="text-[9px] font-bold text-slate-400">예상 LOB</p><p className="text-xs font-black text-blue-600">{selectedIdea.lob}%</p></div>
                          </div>
                        </div>

                        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-black uppercase text-[10px]">
                              <tr>
                                <th className="px-4 py-3 text-center">순서</th>
                                <th className="px-4 py-3">재편성 공정명</th>
                                <th className="px-4 py-3 text-center">인원</th>
                                <th className="px-4 py-3 text-center">사이클 타임</th>
                                <th className="px-4 py-3">재편성 상세 사유</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                              {selectedIdea.proposedSteps.map((pStep, pIdx) => (
                                <tr key={pIdx} className="hover:bg-indigo-50/30 transition-colors">
                                  <td className="px-4 py-3 text-center font-bold text-slate-300">{pIdx + 1}</td>
                                  <td className="px-4 py-3 font-bold text-slate-800">{pStep.name}</td>
                                  <td className="px-4 py-3 text-center font-black text-blue-600">{pStep.workerCount}명</td>
                                  <td className="px-4 py-3 text-center"><span className="bg-slate-100 px-2 py-0.5 rounded-full tabular-nums font-black">{pStep.cycleTime.toFixed(1)}s</span></td>
                                  <td className="px-4 py-3 text-slate-500 text-[11px] leading-tight italic">{pStep.reasoning}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="p-4 bg-slate-50/50 border-t border-slate-100">
                             <p className="text-xs text-slate-600 leading-relaxed"><i className="fa-solid fa-quote-left text-slate-300 mr-2"></i>{selectedIdea.description}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : <div className="text-center py-12 text-slate-400 font-medium">최적화 버튼을 눌러보세요.</div>}
              </div>
            </div>
          </div>
        </div>
      </main>

      <button onClick={() => setSteps([...steps, { id: Date.now().toString(), name: `신규 공정 ${steps.length + 1}`, cycleTime: 10, workerCount: 1 }])} className="fixed bottom-8 right-8 w-14 h-14 bg-blue-600 text-white rounded-full shadow-xl flex items-center justify-center transition-all z-40 active:scale-90" title="공정 추가"><i className="fa-solid fa-plus text-xl"></i></button>
    </div>
  );
};

export default App;
