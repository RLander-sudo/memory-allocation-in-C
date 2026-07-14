/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { lessons, defaultSnippets } from './data/lessons';
import { parseAndSimulate } from './lib/cEngine';
import { MemoryVisualizer } from './components/MemoryVisualizer';
import { CodeSimulator } from './components/CodeSimulator';
import { CConsole } from './components/CConsole';
import { SimulationStep } from './types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, 
  Terminal, 
  Sparkles, 
  AlertTriangle, 
  Cpu, 
  ArrowRight, 
  Play, 
  GraduationCap, 
  Code2, 
  Bookmark, 
  HelpCircle,
  Lightbulb,
  Info
} from 'lucide-react';

export default function App() {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(lessons[0].id);
  const [codeText, setCodeText] = useState<string>(defaultSnippets['snippet_addresses']);
  const [simulationSteps, setSimulationSteps] = useState<SimulationStep[]>([]);
  const [currentLineIndex, setCurrentLineIndex] = useState<number>(0);
  const [compilerError, setCompilerError] = useState<string | null>(null);
  const [sandboxMode, setSandboxMode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'theory' | 'concepts' | 'sandbox'>('theory');

  const selectedLesson = lessons.find(l => l.id === selectedLessonId) || lessons[0];

  // Run interpreter whenever C code changes
  useEffect(() => {
    try {
      const steps = parseAndSimulate(codeText);
      setSimulationSteps(steps);
      setCurrentLineIndex(0);
      setCompilerError(null);
    } catch (err: any) {
      setCompilerError(err.message || 'Syntax error in C code');
    }
  }, [codeText]);

  // Handle lesson switching
  const handleLessonClick = (lessonId: string) => {
    setSandboxMode(false);
    setSelectedLessonId(lessonId);
    setActiveTab('theory');
    const lesson = lessons.find(l => l.id === lessonId);
    if (lesson) {
      setCodeText(defaultSnippets[lesson.snippetId]);
    }
  };

  // Launch Sandbox Mode
  const handleLaunchSandbox = () => {
    setSandboxMode(true);
    setActiveTab('sandbox');
    setCodeText(`// C Memory Sandbox
// Declare variables, pointers, allocate on heap, and test crashes!
#include <stdio.h>
#include <stdlib.h>

int main() {
    int x = 42;
    int *ptr = &x;
    
    // Allocate heap
    int *hptr = malloc(sizeof(int));
    *hptr = 100;
    
    printf("Stack: %d, Heap: %d\\n", *ptr, *hptr);
    
    free(hptr);
    hptr = NULL;
    
    return 0;
}`);
  };

  // Safe navigation of current step index
  const activeStep: SimulationStep | undefined = simulationSteps[currentLineIndex];

  return (
    <div className="min-h-screen bento-bg text-slate-100 flex flex-col antialiased">
      {/* Background glow animations */}
      <div className="glow-spot-1"></div>
      <div className="glow-spot-2"></div>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-slate-950/70 backdrop-blur-md border-b border-white/[0.04] px-6 py-4 flex items-center justify-between" id="app-header">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-tr from-cyan-500 to-indigo-500 rounded-xl text-white shadow-lg shadow-indigo-500/10">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-base tracking-tight text-white flex items-center gap-2">
              C Memory & Pointers <span className="text-[10px] bg-indigo-500/10 text-indigo-300 px-2 py-0.5 rounded-full font-mono uppercase tracking-widest border border-indigo-500/20">Interactive Lab</span>
            </h1>
            <p className="text-[11px] text-slate-400 font-sans">Visual simulator for variables, stack frames, heap blocks, and dereferencing</p>
          </div>
        </div>

        {/* Global actions */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleLessonClick(lessons[0].id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold font-display transition-all cursor-pointer flex items-center gap-1.5 ${
              !sandboxMode && activeTab === 'theory'
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shadow-md shadow-indigo-500/5'
                : 'bg-slate-900/50 text-slate-400 hover:text-slate-200 border border-white/[0.04]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Guided Lessons</span>
          </button>
          <button
            onClick={handleLaunchSandbox}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold font-display transition-all cursor-pointer flex items-center gap-1.5 ${
              sandboxMode
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-md shadow-emerald-500/5'
                : 'bg-slate-900/50 text-slate-400 hover:text-slate-200 border border-white/[0.04]'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>Memory Sandbox</span>
          </button>
        </div>
      </header>

      {/* Main Dashboard Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 max-w-7xl mx-auto w-full">
        
        {/* LEFT COLUMN: syllabus, study materials (Proportion: 5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-6 z-10" id="guide-panel">
          
          {/* guided syllabus panel */}
          <div className="bg-slate-900/35 backdrop-blur-md border border-white/[0.05] rounded-3xl p-6 flex flex-col gap-4 shadow-xl">
            <h2 className="font-display font-bold tracking-wider text-xs text-slate-400 uppercase">Curriculum Roadmap</h2>
            <div className="flex flex-col gap-2.5">
              {lessons.map((lesson) => {
                const isSelected = selectedLessonId === lesson.id && !sandboxMode;
                return (
                  <button
                    key={lesson.id}
                    onClick={() => handleLessonClick(lesson.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all duration-300 flex items-center justify-between group cursor-pointer ${
                      isSelected 
                        ? 'bg-indigo-500/[0.08] border-indigo-500/30 shadow-[0_4px_20px_rgba(99,102,241,0.05)]' 
                        : 'bg-slate-950/40 border-white/[0.02] hover:bg-slate-950/70 hover:border-white/[0.06]'
                    }`}
                  >
                    <div className="flex flex-col gap-1 pr-4">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold font-display ${isSelected ? 'text-indigo-400' : 'text-slate-300'}`}>
                          {lesson.title}
                        </span>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-sans uppercase font-semibold ${
                          lesson.difficulty === 'Beginner' 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : lesson.difficulty === 'Intermediate'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}>
                          {lesson.difficulty}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-normal line-clamp-1 group-hover:text-slate-300 transition-colors">
                        {lesson.subtitle}
                      </p>
                    </div>
                    <div className={`p-1.5 rounded-lg transition-all ${isSelected ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-900 text-slate-500 group-hover:text-slate-400'}`}>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* study notebook tab controls */}
          <div className="bg-slate-900/35 backdrop-blur-md border border-white/[0.05] rounded-3xl flex-1 flex flex-col overflow-hidden min-h-[380px] shadow-xl hover:border-slate-800 hover:shadow-indigo-500/[0.01] transition-all duration-300">
            <div className="flex p-1.5 bg-slate-950/40 rounded-2xl border border-white/[0.03] m-4 mb-2">
              <button
                onClick={() => {
                  if (sandboxMode) setSandboxMode(false);
                  setActiveTab('theory');
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold font-display tracking-wide text-center transition-all cursor-pointer ${
                  activeTab === 'theory' && !sandboxMode
                    ? 'bg-indigo-500/15 border border-indigo-500/20 text-indigo-300 shadow-[0_2px_10px_rgba(99,102,241,0.05)]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/20'
                }`}
              >
                <span className="flex items-center justify-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Lesson Notes
                </span>
              </button>
              <button
                onClick={() => {
                  if (sandboxMode) setSandboxMode(false);
                  setActiveTab('concepts');
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold font-display tracking-wide text-center transition-all cursor-pointer ${
                  activeTab === 'concepts' && !sandboxMode
                    ? 'bg-indigo-500/15 border border-indigo-500/20 text-indigo-300 shadow-[0_2px_10px_rgba(99,102,241,0.05)]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/20'
                }`}
              >
                <span className="flex items-center justify-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5" />
                  Quick Syntax
                </span>
              </button>
            </div>

            {/* TAB CONTENT */}
            <div className="flex-1 p-5 pt-3 overflow-y-auto max-h-[550px] leading-relaxed">
              <AnimatePresence mode="wait">
                {sandboxMode ? (
                  <motion.div
                    key="sandbox-tab"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="flex flex-col gap-4"
                  >
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 flex items-start gap-2.5">
                      <Code2 className="w-5 h-5 flex-shrink-0" />
                      <div>
                        <h4 className="font-bold font-sans text-xs uppercase tracking-wider">Free SandBox Mode Active</h4>
                        <p className="text-[11px] leading-relaxed text-slate-300 mt-1">
                          You are currently inside the pointer playground. Edit the C code on the right directly! You can create variables, link pointers, use `malloc()` and check for leaks or crashes.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3.5 mt-2">
                      <h4 className="font-sans font-bold text-xs text-slate-300 uppercase tracking-widest">Supported Statements:</h4>
                      <div className="grid grid-cols-1 gap-2 text-xs font-mono text-slate-400">
                        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900">
                          <span className="text-indigo-400 font-bold block mb-1">// Declaration:</span>
                          <code>int x = 40;<br />int *p = &x;<br />int **pp = &p;</code>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900">
                          <span className="text-cyan-400 font-bold block mb-1">// Heap Allocation:</span>
                          <code>int *ptr = malloc(8);<br />free(ptr);</code>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900">
                          <span className="text-emerald-400 font-bold block mb-1">// Dereferencing & Reading:</span>
                          <code>*p = 100;<br />printf("Val: %d", *p);</code>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : activeTab === 'theory' ? (
                  <motion.div
                    key="theory-tab"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="prose prose-invert max-w-none text-slate-300 text-xs font-sans leading-relaxed flex flex-col gap-4"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 border-b border-slate-800 pb-2 mb-2 font-mono">
                      <GraduationCap className="w-4 h-4 text-indigo-400" />
                      <span>COURSE OUTLINE & THEORY</span>
                    </div>

                    <h3 className="font-sans font-bold text-lg text-white mb-1">{selectedLesson.title}</h3>
                    <p className="text-slate-400 italic mb-3 text-xs leading-relaxed">{selectedLesson.description}</p>

                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {selectedLesson.concepts.map((concept, i) => (
                        <span key={i} className="bg-slate-950 border border-slate-800 text-slate-400 px-2 py-0.5 rounded text-[10px] font-mono">
                          {concept}
                        </span>
                      ))}
                    </div>

                    {/* Pre-formatted visual block notes of C memory principles */}
                    <div className="bg-[#050811] p-4 rounded-xl border border-slate-900 text-[11px] leading-relaxed text-slate-300 font-sans shadow-inner">
                      <h4 className="font-bold text-xs text-white mb-2 flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4 text-yellow-500" />
                        Key Visual Concept
                      </h4>
                      <p className="text-slate-400 leading-relaxed text-[11.5px]">
                        As you step through the code on the right, look at how variables map to RAM slots. 
                        A **Pointer** is simply a stack cell carrying a hex address value. 
                        Its arrow targets the variable resting at that exact address.
                      </p>
                    </div>

                    {/* Quick overview bullet list */}
                    <div className="mt-2 text-[12px] text-slate-300 flex flex-col gap-2 leading-relaxed">
                      {selectedLessonId === 'lesson1' && (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>Stack Segment:</strong> Managed automatically. Declaring local variables reserves sequential addresses that grow downwards (e.g. 0x7ffd80 to 0x7ffd7c).</p>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>Address-Of Operator (&amp;):</strong> Placed before variables to extract their physical hexadecimal location inside RAM.</p>
                          </div>
                        </>
                      )}

                      {selectedLessonId === 'lesson2' && (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>The * Operator:</strong> Modifies target variables directly via indirect access. Writing <code>*p = 50</code> writes 50 directly to the memory address stored inside <code>p</code>.</p>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>Dereference Crash:</strong> Dereferencing an uninitialized or NULL (0x0) pointer is illegal and instantly throws a Segmentation Fault.</p>
                          </div>
                        </>
                      )}

                      {selectedLessonId === 'lesson3' && (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>The Heap Segment:</strong> Shared playground for dynamic allocations. Outlives functions and only deallocates when manually returned.</p>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>malloc vs free:</strong> Malloc allocates byte arrays. Free deallocates them. Forgetting free leaves memory locked, creating leaks.</p>
                          </div>
                        </>
                      )}

                      {selectedLessonId === 'lesson4' && (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>Array Decay:</strong> Array name variables inherently store the address of element index 0. This is why you don't need &amp; when assigning arrays to pointers.</p>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>Pointer Arithmetic Stride:</strong> Adding 1 automatically offsets the address by the size of the base type (4 bytes for int, 8 for double, etc.).</p>
                          </div>
                        </>
                      )}

                      {selectedLessonId === 'lesson5' && (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>Dangling Pointers:</strong> When you free memory, the pointer still contains the address, but pointing to garbage. Accessing it triggers crashes.</p>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5 flex-shrink-0"></span>
                            <p><strong>Double Free Core Violation:</strong> Freeing a heap block twice corrupts system lists and is a major security flaw.</p>
                          </div>
                        </>
                      )}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="concepts-tab"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="flex flex-col gap-4 text-xs"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 border-b border-slate-800 pb-2 mb-1 font-mono">
                      <Bookmark className="w-4 h-4 text-indigo-400" />
                      <span>POINTER OPERATORS & REFERENCE GUIDE</span>
                    </div>

                    <div className="flex flex-col gap-3 font-sans">
                      <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-900 flex flex-col gap-1.5">
                        <span className="font-mono text-cyan-400 font-bold text-[13px]">&amp; operator (Address-Of)</span>
                        <p className="text-slate-400 text-[11.5px] leading-relaxed">
                          Gets the location address in memory of any declared variable.
                        </p>
                        <code className="text-xs bg-slate-900 px-2 py-1.5 rounded border border-slate-800 text-indigo-300 mt-1 font-mono">
                          int x = 5;<br />
                          int *p = &amp;x; // p holds e.g. 0x7ffd04
                        </code>
                      </div>

                      <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-900 flex flex-col gap-1.5">
                        <span className="font-mono text-cyan-400 font-bold text-[13px]">* operator (Dereference)</span>
                        <p className="text-slate-400 text-[11.5px] leading-relaxed">
                          Accesses or modifies the value held at the pointer's destination address.
                        </p>
                        <code className="text-xs bg-slate-900 px-2 py-1.5 rounded border border-slate-800 text-indigo-300 mt-1 font-mono">
                          *p = 10; // score at address p is now 10
                        </code>
                      </div>

                      <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-900 flex flex-col gap-1.5">
                        <span className="font-mono text-emerald-400 font-bold text-[13px]">malloc(size_t size)</span>
                        <p className="text-slate-400 text-[11.5px] leading-relaxed">
                          Requests a raw dynamic block from the Heap. Size must be specified in bytes (usually with sizeof).
                        </p>
                        <code className="text-xs bg-slate-900 px-2 py-1.5 rounded border border-slate-800 text-indigo-300 mt-1 font-mono">
                          int *arr = malloc(3 * sizeof(int));
                        </code>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Code simulator + Memory diagrams (Proportion: 7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-6" id="visual-lab-panel">
          
          {/* Top Panel: Live Code Simulator & Stepped debugger */}
          <div className="flex flex-col gap-6">
            <CodeSimulator
              code={codeText}
              currentLineIndex={currentLineIndex}
              totalLines={codeText.split('\n').length}
              onLineChange={setCurrentLineIndex}
              onCodeChange={setCodeText}
              compilerError={compilerError}
            />
          </div>

          {/* Middle Panel: Visual Memory Grid */}
          <div className="flex-1">
            <MemoryVisualizer
              stack={activeStep?.stack || []}
              heap={activeStep?.heap || []}
              highlightedAddresses={[]}
            />
          </div>

          {/* Bottom Panel: Interactive stdout console terminal */}
          <div>
            <CConsole
              stdout={activeStep?.stdout || []}
              error={activeStep?.error || null}
              statusMessage={activeStep?.statusMessage || "Line-by-line tracing starting..."}
            />
          </div>

        </section>
      </main>

      {/* Footer credits and information */}
      <footer className="mt-auto py-6 border-t border-white/[0.04] bg-slate-950/40 backdrop-blur-md text-center text-xs text-slate-500 font-sans flex flex-col items-center gap-1">
        <span className="flex items-center gap-1.5">
          <Info className="w-4 h-4 text-slate-600" />
          Crafted visually for C developers, student computer science lectures, and embedded engineers.
        </span>
        <span>C Memory & Pointers Laboratory &copy; 2026. All operations simulated on a standard sandboxed environment.</span>
      </footer>
    </div>
  );
}
