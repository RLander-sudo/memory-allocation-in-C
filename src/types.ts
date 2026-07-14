/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MemoryCell {
  id: string;
  address: string;          // Hex address, e.g., "0x7ffd04"
  name: string;             // Name of variable, e.g., "x", or "malloc block"
  type: string;             // Data type, e.g., "int", "int*", "char"
  value: string | number;   // Stored value (can be a hex address if pointer)
  displayValue: string;     // Value for visualization
  size: number;             // Size in bytes
  segment: 'stack' | 'heap';
  isAllocated: boolean;     // For heap blocks, whether they're active
  isPointer: boolean;       // Is this a pointer?
  pointsToAddress: string | null; // If pointer, what address does it point to?
  scope?: string;           // E.g., "main", "helper"
  highlighted: boolean;     // Highlight if changed/accessed in current step
}

export interface SimulationStep {
  lineIndex: number;        // Index of the current executing line of C code
  stack: MemoryCell[];      // Current list of stack cells
  heap: MemoryCell[];       // Current list of heap cells
  stdout: string[];         // Captured stdout prints (e.g. from printf)
  statusMessage: string;    // Interactive commentary on what happened
  explanation: string;      // Deep dive into why it happened, connection to C principles
  error: string | null;     // Any runtime error, e.g., Segfault, Memory Leak, Double Free
  activeVariables: Record<string, string>; // Maps variable names to their address
}

export interface CodeSnippet {
  id: string;
  title: string;
  description: string;
  code: string;
  defaultSteps?: SimulationStep[]; // Pre-compiled/simulated steps for complex snippets
}

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string; // e.g., "10 mins"
  description: string;
  concepts: string[];
  snippetId: string;
  theoryMarkdown: string;
}
