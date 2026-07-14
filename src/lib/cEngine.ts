/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MemoryCell, SimulationStep } from '../types';

// Helper to convert decimal to a clean hex address
function toHex(num: number): string {
  return '0x' + num.toString(16).toLowerCase();
}

// Simple helper to parse size of C types
function getPointerBaseType(type: string): string {
  if (type.endsWith('*')) {
    return type.slice(0, -1).trim();
  }
  return type;
}

function getTypeSize(type: string): number {
  if (type.endsWith('*')) {
    return 8; // All pointers are 8 bytes on 64-bit systems
  }
  const clean = type.trim();
  switch (clean) {
    case 'char': return 1;
    case 'short': return 2;
    case 'int': return 4;
    case 'float': return 4;
    case 'double': return 8;
    default: return 4; // Default to 4 bytes
  }
}

// Clean code line for parsing
function cleanLine(line: string): string {
  // Strip trailing/leading space, ignore comments
  let l = line.trim();
  if (l.startsWith('//')) return '';
  const commentIdx = l.indexOf('//');
  if (commentIdx !== -1) {
    l = l.substring(0, commentIdx).trim();
  }
  // Strip trailing semicolon
  if (l.endsWith(';')) {
    l = l.slice(0, -1).trim();
  }
  return l;
}

export function parseAndSimulate(codeText: string): SimulationStep[] {
  const steps: SimulationStep[] = [];
  const lines = codeText.split('\n');

  // Initial registers/allocations
  let stackPointer = 0x7ffd80; // Decrements for stack variables
  let heapPointer = 0x55b100;  // Increments for heap mallocs

  let currentStack: MemoryCell[] = [];
  let currentHeap: MemoryCell[] = [];
  let stdout: string[] = [];
  let variables: Record<string, { address: string; type: string; size: number }> = {};
  
  // Tracks malloc'd blocks: address -> { size: number, type: string, isAllocated: boolean }
  const heapAllocations: Record<string, { size: number; type: string; isAllocated: boolean }> = {};

  // For storing values in memory cells
  // address -> { value: string | number, name: string }
  const memoryValues: Record<string, { value: string | number; name: string; type: string }> = {};

  // Track dangling pointer candidates and warnings
  // e.g., if code calls free(ptr), we mark the block as unallocated,
  // but ptr's value is still the old address. If user dereferences ptr, it's a Use-After-Free crash!

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = cleanLine(rawLine);

    // If it's a boilerplate or empty line, create a step but don't change state much
    if (!line || line === '{' || line === '}' || line.startsWith('#include') || line.startsWith('int main') || line.startsWith('return')) {
      // Just emit a simple step representing visual progress
      let msg = '';
      let explanation = '';
      
      if (line.startsWith('#include')) {
        msg = "Pre-processor directive: includes standard input-output header.";
        explanation = "The standard library `<stdio.h>` is imported to enable console prints via `printf`, and `<stdlib.h>` is included for memory allocation functions like `malloc` and `free`.";
      } else if (line.startsWith('int main')) {
        msg = "Program execution begins at main() function.";
        explanation = "Every C program starts running from the `main` function. The operating system allocates the initial Stack Frame for this function.";
      } else if (line.startsWith('return')) {
        msg = "main() function completes and returns 0.";
        explanation = "Returning 0 from `main` indicates that the program finished successfully without errors.";
      } else {
        // Skip empty lines in visual step list to keep debugging dense and exciting
        continue;
      }

      steps.push({
        lineIndex: i,
        stack: cloneCells(currentStack),
        heap: cloneCells(currentHeap),
        stdout: [...stdout],
        statusMessage: msg,
        explanation: explanation,
        error: null,
        activeVariables: getVarAddresses(variables)
      });
      continue;
    }

    // Prepare variables for this step's highlights
    let stepError: string | null = null;
    let stepMsg = '';
    let stepExplanation = '';
    let highlightedAddresses = new Set<string>();

    try {
      // 1. DYNAMIC ALLOCATION FREE: free(ptr)
      if (line.startsWith('free(')) {
        const match = line.match(/free\s*\(([^)]+)\)/);
        if (!match) throw new Error("Invalid free() syntax");
        const ptrName = match[1].trim();
        
        const varInfo = variables[ptrName];
        if (!varInfo) {
          throw new Error(`Compiler error: Undefined variable '${ptrName}' passed to free()`);
        }
        
        const ptrValAddress = memoryValues[varInfo.address]?.value as string;
        if (!ptrValAddress || ptrValAddress === '0x0' || ptrValAddress === 'NULL') {
          // Double free or freeing NULL
          if (ptrValAddress === '0x0' || ptrValAddress === 'NULL') {
            stepMsg = `free(${ptrName}) called on NULL pointer.`;
            stepExplanation = "Freeing a NULL pointer is a safe, non-op instruction in standard C. No memory was modified.";
          } else {
            throw new Error(`Segmentation fault: Attempted to free undefined pointer address.`);
          }
        } else {
          // Check if it exists in heap
          const heapBlock = heapAllocations[ptrValAddress];
          if (!heapBlock) {
            // Freeing stack memory! Crash!
            const onStack = currentStack.find(c => c.address === ptrValAddress);
            if (onStack) {
              throw new Error(`Segmentation Fault (SIGSEGV): Attempted to free stack memory address '${ptrValAddress}' belonging to '${onStack.name}'. You can only free() addresses allocated by malloc/calloc/realloc!`);
            } else {
              throw new Error(`Segmentation Fault (SIGSEGV): Invalid free() on unallocated or stack address '${ptrValAddress}'!`);
            }
          } else if (!heapBlock.isAllocated) {
            // Double Free!
            throw new Error(`Double Free Detected! Attempted to free heap block at '${ptrValAddress}' which has already been freed! This causes memory corruption and security vulnerabilities.`);
          } else {
            // Success free
            heapBlock.isAllocated = false;
            // Mark all cells inside this block as unallocated
            const numCellsInBlock = heapBlock.size / 4; // assuming 4 bytes per visualized cell block
            for (let b = 0; b < currentHeap.length; b++) {
              const cellAddrVal = parseInt(currentHeap[b].address, 16);
              const blockStartVal = parseInt(ptrValAddress, 16);
              if (cellAddrVal >= blockStartVal && cellAddrVal < blockStartVal + heapBlock.size) {
                currentHeap[b].isAllocated = false;
                currentHeap[b].highlighted = true;
                highlightedAddresses.add(currentHeap[b].address);
              }
            }

            // Highlight pointer variable
            highlightedAddresses.add(varInfo.address);
            const ptrCell = currentStack.find(c => c.address === varInfo.address);
            if (ptrCell) ptrCell.highlighted = true;

            stepMsg = `Deallocated memory block at ${ptrValAddress} using free(${ptrName}).`;
            stepExplanation = `The heap memory block at ${ptrValAddress} is returned to the OS. IMPORTANT: '${ptrName}' still holds the address ${ptrValAddress}, making it a **Dangling Pointer**! Dereferencing it now will trigger a Use-After-Free segmentation fault until you set it to NULL.`;
          }
        }
      }
      
      // 2. DECLARATIONS / ASSIGNMENTS
      // E.g., int x = 10;
      // E.g., int *p = &x;
      // E.g., int *p = malloc(sizeof(int));
      else if (line.includes('=') || line.match(/^(int|char|double|float|short)\s+\*?\*?\s*[a-zA-Z_]\s*/)) {
        let declType = '';
        let varName = '';
        let rValue = '';
        let isDeclaration = false;

        // Is it declaration + assignment?
        // Match e.g. "int *ptr = &x" or "int x = 10" or "char* p = malloc(4)"
        const declMatch = line.match(/^(int|char|double|float|short)\s*(\*+)?\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*(=)?\s*(.*)$/);

        if (declMatch) {
          isDeclaration = true;
          const baseType = declMatch[1];
          const stars = declMatch[2] || '';
          declType = baseType + stars;
          varName = declMatch[3].trim();
          rValue = (declMatch[5] || '').trim();
        } else {
          // Just assignment: e.g. "x = 40" or "*p = 20" or "ptr[1] = 5"
          const assignMatch = line.match(/^(\*+)?\s*([a-zA-Z_][a-zA-Z0-9_]*)(\[[^\]]+\])?\s*=\s*(.*)$/);
          if (assignMatch) {
            isDeclaration = false;
            const stars = assignMatch[1] || '';
            const name = assignMatch[2].trim();
            const indexer = assignMatch[3] || '';
            const valueExpr = assignMatch[4].trim();

            varName = name;
            declType = variables[name]?.type || 'int';
            
            if (stars) {
              // Dereference assignment: e.g. *p = 20;
              rValue = `DEREF:${stars}:${valueExpr}`;
            } else if (indexer) {
              // Array index assignment: e.g. ptr[1] = 5;
              const idxMatch = indexer.match(/\[([^\]]+)\]/);
              const idx = idxMatch ? parseInt(idxMatch[1].trim()) : 0;
              rValue = `INDEX:${idx}:${valueExpr}`;
            } else {
              // Simple assignment: e.g. p = &x; or p = malloc(8);
              rValue = valueExpr;
            }
          } else {
            throw new Error(`Syntax error in C assignment: ${line}`);
          }
        }

        // --- EXECUTE DECLARATION ---
        if (isDeclaration) {
          if (variables[varName]) {
            throw new Error(`Compiler error: Redefinition of variable '${varName}'`);
          }

          // Allocate on Stack
          const size = getTypeSize(declType);
          stackPointer -= size;
          // Align stack to 4 bytes boundary for neatness
          const alignedAddress = toHex(stackPointer);

          variables[varName] = {
            address: alignedAddress,
            type: declType,
            size: size
          };

          // Default stack cell creation
          const isPtr = declType.includes('*');
          let cellValue: string | number = 0;
          let cellDisplay = '0';

          if (isPtr) {
            cellValue = '0x0';
            cellDisplay = 'NULL';
          }

          const newCell: MemoryCell = {
            id: `stack_${alignedAddress}`,
            address: alignedAddress,
            name: varName,
            type: declType,
            value: cellValue,
            displayValue: cellDisplay,
            size: size,
            segment: 'stack',
            isAllocated: true,
            isPointer: isPtr,
            pointsToAddress: isPtr ? '0x0' : null,
            highlighted: true
          };

          currentStack.push(newCell);
          memoryValues[alignedAddress] = { value: cellValue, name: varName, type: declType };
          highlightedAddresses.add(alignedAddress);

          stepMsg = `Declared variable '${varName}' of type '${declType}' on the Stack (${size} bytes).`;
          stepExplanation = `Stack variables are automatically managed by the compiler. A memory cell at address ${alignedAddress} was reserved.`;
        }

        // --- PROCESS VALUE EXPRESSION AND ASSIGN (rValue) ---
        if (rValue) {
          const varAddress = variables[varName]?.address;
          if (!varAddress) {
            throw new Error(`Compiler error: Undefined variable '${varName}'`);
          }

          const targetCell = currentStack.find(c => c.address === varAddress);

          // 1. Reference assignment: e.g., p = &x
          if (rValue.startsWith('&')) {
            const refVar = rValue.substring(1).trim();
            const refVarInfo = variables[refVar];
            if (!refVarInfo) {
              throw new Error(`Compiler error: Cannot take address of undefined variable '${refVar}'`);
            }
            
            // Assign value
            memoryValues[varAddress].value = refVarInfo.address;
            if (targetCell) {
              targetCell.value = refVarInfo.address;
              targetCell.displayValue = refVarInfo.address;
              targetCell.pointsToAddress = refVarInfo.address;
              targetCell.highlighted = true;
            }
            highlightedAddresses.add(varAddress);

            stepMsg = `${isDeclaration ? 'Declared and assigned' : 'Assigned'} pointer '${varName}' to the address of '${refVar}' (${refVarInfo.address}).`;
            stepExplanation = `The reference operator \`&\` gets the memory address of '${refVar}'. Now, '${varName}' holds that address and visually points to '${refVar}' in the Stack.`;
          }

          // 2. Malloc/Calloc Dynamic Allocation: e.g., p = malloc(4) or malloc(sizeof(int))
          else if (rValue.includes('malloc(') || rValue.includes('calloc(')) {
            const isCalloc = rValue.includes('calloc(');
            // Parse arguments
            let byteSize = 4; // default
            
            if (isCalloc) {
              // calloc(num, size)
              const match = rValue.match(/calloc\s*\(\s*([^,]+)\s*,\s*([^)]+)\)/);
              if (match) {
                const num = parseInt(match[1].replace(/sizeof\([^)]+\)/g, '4').trim()) || 1;
                const sz = parseInt(match[2].replace(/sizeof\([^)]+\)/g, '4').trim()) || 4;
                byteSize = num * sz;
              }
            } else {
              // malloc(size)
              const match = rValue.match(/malloc\s*\(\s*([^)]+)\)/);
              if (match) {
                const inner = match[1].trim();
                if (inner.includes('sizeof')) {
                  const typeMatch = inner.match(/sizeof\s*\(\s*([^)]+)\)/);
                  const typeSize = typeMatch ? getTypeSize(typeMatch[1]) : 4;
                  // Handle sizeof(type) * multiplier
                  if (inner.includes('*')) {
                    const parts = inner.split('*');
                    let multiplier = 1;
                    for (const p of parts) {
                      if (!p.includes('sizeof')) multiplier = parseInt(p.trim()) || 1;
                    }
                    byteSize = typeSize * multiplier;
                  } else {
                    byteSize = typeSize;
                  }
                } else {
                  byteSize = parseInt(inner) || 4;
                }
              }
            }

            // Create Heap Block
            const blockAddress = toHex(heapPointer);
            heapPointer += byteSize;

            heapAllocations[blockAddress] = {
              size: byteSize,
              type: getPointerBaseType(declType),
              isAllocated: true
            };

            // Visualize individual cells inside this heap block (each 4 bytes is 1 cell)
            const numCells = Math.max(1, Math.ceil(byteSize / 4));
            const subType = getPointerBaseType(declType);
            for (let c = 0; c < numCells; c++) {
              const cellAddr = toHex(parseInt(blockAddress, 16) + (c * 4));
              const subCell: MemoryCell = {
                id: `heap_${cellAddr}`,
                address: cellAddr,
                name: `${varName}[${c}]`,
                type: subType,
                value: isCalloc ? 0 : '?',
                displayValue: isCalloc ? '0' : '?',
                size: 4,
                segment: 'heap',
                isAllocated: true,
                isPointer: false,
                pointsToAddress: null,
                highlighted: true
              };
              currentHeap.push(subCell);
              memoryValues[cellAddr] = { value: isCalloc ? 0 : '?', name: `${varName}[${c}]`, type: subType };
              highlightedAddresses.add(cellAddr);
            }

            // Set pointer variable's value on stack
            memoryValues[varAddress].value = blockAddress;
            if (targetCell) {
              targetCell.value = blockAddress;
              targetCell.displayValue = blockAddress;
              targetCell.pointsToAddress = blockAddress;
              targetCell.highlighted = true;
            }
            highlightedAddresses.add(varAddress);

            stepMsg = `Allocated ${byteSize} bytes on the Heap at ${blockAddress} and assigned to pointer '${varName}'.`;
            stepExplanation = `Unlike Stack memory, Heap memory allocated via \`${isCalloc ? 'calloc' : 'malloc'}\` persists until explicitly freed via \`free()\`. ${isCalloc ? '`calloc` also initializes all allocated bytes to zero.' : 'The values are uninitialized (garbage values) represented by `?`.'}`;
          }

          // 3. Realloc: ptr = realloc(ptr, 8)
          else if (rValue.includes('realloc(')) {
            const match = rValue.match(/realloc\s*\(\s*([^,]+)\s*,\s*([^)]+)\)/);
            if (!match) throw new Error("Invalid realloc() syntax");
            
            const reallocPtrName = match[1].trim();
            const innerSize = match[2].trim();
            let newSize = 8;
            if (innerSize.includes('sizeof')) {
              const typeMatch = innerSize.match(/sizeof\s*\(\s*([^)]+)\)/);
              const typeSize = typeMatch ? getTypeSize(typeMatch[1]) : 4;
              if (innerSize.includes('*')) {
                const parts = innerSize.split('*');
                let multiplier = 1;
                for (const p of parts) {
                  if (!p.includes('sizeof')) multiplier = parseInt(p.trim()) || 1;
                }
                newSize = typeSize * multiplier;
              } else {
                newSize = typeSize;
              }
            } else {
              newSize = parseInt(innerSize) || 8;
            }

            const reallocPtrVar = variables[reallocPtrName];
            if (!reallocPtrVar) throw new Error(`Undefined pointer '${reallocPtrName}' in realloc()`);

            const oldAddress = memoryValues[reallocPtrVar.address]?.value as string;
            if (!oldAddress || oldAddress === '0x0' || oldAddress === 'NULL') {
              throw new Error(`Segmentation Fault: Cannot reallocate NULL or invalid pointer!`);
            }

            const oldBlock = heapAllocations[oldAddress];
            if (!oldBlock || !oldBlock.isAllocated) {
              throw new Error(`Segmentation Fault: Attempted to realloc invalid/freed heap block!`);
            }

            // Create a new heap block with expanded size (and copy content)
            const newBlockAddress = toHex(heapPointer);
            heapPointer += newSize;

            heapAllocations[newBlockAddress] = {
              size: newSize,
              type: oldBlock.type,
              isAllocated: true
            };

            // Mark old block as freed
            oldBlock.isAllocated = false;
            for (const cell of currentHeap) {
              const addrInt = parseInt(cell.address, 16);
              const oldStartInt = parseInt(oldAddress, 16);
              if (addrInt >= oldStartInt && addrInt < oldStartInt + oldBlock.size) {
                cell.isAllocated = false;
                cell.highlighted = true;
                highlightedAddresses.add(cell.address);
              }
            }

            // Allocate new cells and copy data
            const numNewCells = Math.max(1, Math.ceil(newSize / 4));
            const oldCellsNum = Math.ceil(oldBlock.size / 4);
            for (let c = 0; c < numNewCells; c++) {
              const cellAddr = toHex(parseInt(newBlockAddress, 16) + (c * 4));
              let oldVal: string | number = '?';
              if (c < oldCellsNum) {
                const oldCellAddr = toHex(parseInt(oldAddress, 16) + (c * 4));
                oldVal = memoryValues[oldCellAddr]?.value ?? '?';
              }

              const newCell: MemoryCell = {
                id: `heap_${cellAddr}`,
                address: cellAddr,
                name: `${varName}[${c}]`,
                type: oldBlock.type,
                value: oldVal,
                displayValue: String(oldVal),
                size: 4,
                segment: 'heap',
                isAllocated: true,
                isPointer: false,
                pointsToAddress: null,
                highlighted: true
              };
              currentHeap.push(newCell);
              memoryValues[cellAddr] = { value: oldVal, name: `${varName}[${c}]`, type: oldBlock.type };
              highlightedAddresses.add(cellAddr);
            }

            // Set pointer variable's value on stack
            memoryValues[varAddress].value = newBlockAddress;
            if (targetCell) {
              targetCell.value = newBlockAddress;
              targetCell.displayValue = newBlockAddress;
              targetCell.pointsToAddress = newBlockAddress;
              targetCell.highlighted = true;
            }
            highlightedAddresses.add(varAddress);

            stepMsg = `Reallocated memory block from ${oldAddress} to new Heap address ${newBlockAddress} with size ${newSize} bytes.`;
            stepExplanation = `\`realloc()\` copies existing data to the new memory block, frees the old block, and allocates the expanded size.`;
          }

          // 4. Dereference assignments: e.g., *ptr = 50 or DEREF:*:50
          else if (rValue.startsWith('DEREF:')) {
            const parts = rValue.split(':');
            const stars = parts[1]; // e.g., "*" or "**"
            const expr = parts[2].trim();

            // Evaluate value of expr
            let valToAssign: string | number = expr;
            if (variables[expr]) {
              const exprAddr = variables[expr].address;
              valToAssign = memoryValues[exprAddr]?.value ?? 0;
            } else if (expr.startsWith('&')) {
              const refVar = expr.substring(1).trim();
              const refVarInfo = variables[refVar];
              valToAssign = refVarInfo ? refVarInfo.address : '0x0';
            } else if (expr === 'NULL') {
              valToAssign = '0x0';
            } else {
              // Check if numeric or char
              const parsed = parseInt(expr);
              if (!isNaN(parsed)) valToAssign = parsed;
              else if (expr.startsWith("'") && expr.endsWith("'")) valToAssign = expr.replace(/'/g, '');
            }

            // Get pointer variable address
            const ptrCellVal = memoryValues[varAddress]?.value as string; // E.g., address of x, "0x7ffd04"

            if (!ptrCellVal || ptrCellVal === '0x0' || ptrCellVal === 'NULL') {
              throw new Error(`Segmentation Fault (SIGSEGV): Dereferencing NULL pointer '${varName}'!`);
            }

            if (stars === '*') {
              // Direct dereference assignment
              // Check if heap or stack cell
              const isHeapAddr = currentHeap.some(c => c.address === ptrCellVal);
              const isStackAddr = currentStack.some(c => c.address === ptrCellVal);

              if (isHeapAddr) {
                // Check if freed! Use-After-Free
                const cellHeap = currentHeap.find(c => c.address === ptrCellVal);
                if (cellHeap && !cellHeap.isAllocated) {
                  throw new Error(`Segmentation Fault (SIGSEGV): Use-After-Free! Attempted to write to deallocated heap address '${ptrCellVal}' via pointer '${varName}'!`);
                }
              }

              if (!isHeapAddr && !isStackAddr) {
                throw new Error(`Segmentation Fault (SIGSEGV): Dereferenced invalid pointer address '${ptrCellVal}'!`);
              }

              // Set the value in memory
              memoryValues[ptrCellVal] = {
                value: valToAssign,
                name: memoryValues[ptrCellVal]?.name ?? '',
                type: memoryValues[ptrCellVal]?.type ?? 'int'
              };

              // Update visuals
              let updated = false;
              for (const sc of currentStack) {
                if (sc.address === ptrCellVal) {
                  sc.value = valToAssign;
                  sc.displayValue = String(valToAssign);
                  sc.highlighted = true;
                  updated = true;
                }
              }
              for (const hc of currentHeap) {
                if (hc.address === ptrCellVal) {
                  hc.value = valToAssign;
                  hc.displayValue = String(valToAssign);
                  hc.highlighted = true;
                  updated = true;
                }
              }

              // Highlight pointer itself as well
              if (targetCell) targetCell.highlighted = true;
              highlightedAddresses.add(ptrCellVal);
              highlightedAddresses.add(varAddress);

              stepMsg = `Dereferenced pointer '${varName}' (*${varName}) and wrote value ${valToAssign} to memory address ${ptrCellVal}.`;
              stepExplanation = `By writing \`*${varName} = ${valToAssign}\`, we bypass the pointer variable itself and write directly to the target memory cell '${memoryValues[ptrCellVal]?.name || 'unnamed'}' stored at ${ptrCellVal}.`;
            } else if (stars === '**') {
              // Double dereference: e.g. **pp = 150
              const firstPtrVal = memoryValues[varAddress]?.value as string; // Address of p
              if (!firstPtrVal || firstPtrVal === '0x0' || firstPtrVal === 'NULL') {
                throw new Error(`Segmentation Fault (SIGSEGV): Dereferencing NULL pointer '${varName}'!`);
              }

              const targetAddress = memoryValues[firstPtrVal]?.value as string; // Address of x
              if (!targetAddress || targetAddress === '0x0' || targetAddress === 'NULL') {
                throw new Error(`Segmentation Fault (SIGSEGV): Double dereferencing NULL address at level 2!`);
              }

              // Set value
              memoryValues[targetAddress] = {
                value: valToAssign,
                name: memoryValues[targetAddress]?.name ?? '',
                type: memoryValues[targetAddress]?.type ?? 'int'
              };

              // Update visuals
              for (const sc of currentStack) {
                if (sc.address === targetAddress) {
                  sc.value = valToAssign;
                  sc.displayValue = String(valToAssign);
                  sc.highlighted = true;
                }
                if (sc.address === varAddress || sc.address === firstPtrVal) {
                  sc.highlighted = true;
                }
              }
              for (const hc of currentHeap) {
                if (hc.address === targetAddress) {
                  hc.value = valToAssign;
                  hc.displayValue = String(valToAssign);
                  hc.highlighted = true;
                }
              }

              highlightedAddresses.add(varAddress);
              highlightedAddresses.add(firstPtrVal);
              highlightedAddresses.add(targetAddress);

              stepMsg = `Double-dereferenced pointer '${varName}' (**${varName}) and wrote value ${valToAssign} to the final target address ${targetAddress}.`;
              stepExplanation = `\`**${varName}\` traces two hops: First, it looks at the address '${varName}' points to (${firstPtrVal}), then it looks at the address stored in *that* cell (${targetAddress}), and writes to it.`;
            }
          }

          // 5. Indexing: e.g. ptr[1] = 42 or INDEX:1:42
          else if (rValue.startsWith('INDEX:')) {
            const parts = rValue.split(':');
            const index = parseInt(parts[1]);
            const expr = parts[2].trim();

            let valToAssign: string | number = expr;
            const parsed = parseInt(expr);
            if (!isNaN(parsed)) valToAssign = parsed;

            // Address of ptr
            const baseAddress = memoryValues[varAddress]?.value as string;
            if (!baseAddress || baseAddress === '0x0' || baseAddress === 'NULL') {
              throw new Error(`Segmentation Fault: Cannot index NULL pointer '${varName}'!`);
            }

            // Cell size inside the pointer block
            const baseType = getPointerBaseType(declType);
            const sizeOfBase = getTypeSize(baseType);
            const targetCellAddr = toHex(parseInt(baseAddress, 16) + (index * sizeOfBase));

            // Is the address in heap?
            const isHeapAddr = currentHeap.some(c => c.address === targetCellAddr);
            if (isHeapAddr) {
              const cellHeap = currentHeap.find(c => c.address === targetCellAddr);
              if (cellHeap && !cellHeap.isAllocated) {
                throw new Error(`Segmentation Fault (SIGSEGV): Use-After-Free! Attempted to index deallocated heap memory via '${varName}[${index}]'!`);
              }
            } else {
              // Stack bounds or invalid access check
              const isStackAddr = currentStack.some(c => c.address === targetCellAddr);
              if (!isStackAddr) {
                throw new Error(`Segmentation Fault (SIGSEGV): Out of bounds memory access! Index ${index} resolves to invalid address ${targetCellAddr}.`);
              }
            }

            // Write to memory
            memoryValues[targetCellAddr] = {
              value: valToAssign,
              name: memoryValues[targetCellAddr]?.name ?? `${varName}[${index}]`,
              type: baseType
            };

            // Update visuals
            for (const sc of currentStack) {
              if (sc.address === targetCellAddr) {
                sc.value = valToAssign;
                sc.displayValue = String(valToAssign);
                sc.highlighted = true;
              }
            }
            for (const hc of currentHeap) {
              if (hc.address === targetCellAddr) {
                hc.value = valToAssign;
                hc.displayValue = String(valToAssign);
                hc.highlighted = true;
              }
            }

            if (targetCell) targetCell.highlighted = true;
            highlightedAddresses.add(varAddress);
            highlightedAddresses.add(targetCellAddr);

            stepMsg = `Assigned value ${valToAssign} to ${varName}[${index}] at address ${targetCellAddr}.`;
            stepExplanation = `In C, array indexing is syntax sugar for pointer arithmetic: \`${varName}[${index}]\` is exactly equivalent to \`*(${varName} + ${index})\`. The address is calculated as: \`Base Address (${baseAddress}) + (${index} * sizeof(${baseType}))\`.`;
          }

          // 6. Normal value assignment: x = 20 or p = NULL or p = q
          else {
            let valToAssign: string | number = rValue;
            let pointsTo: string | null = null;
            let isPtr = declType.includes('*');

            if (rValue === 'NULL' || rValue === '0') {
              valToAssign = '0x0';
              pointsTo = '0x0';
            } else if (variables[rValue]) {
              // Copy value from another variable: e.g. p = q;
              const sourceVarAddr = variables[rValue].address;
              valToAssign = memoryValues[sourceVarAddr]?.value ?? 0;
              if (isPtr) {
                pointsTo = String(valToAssign);
              }
              // Highlight source variable too
              const srcCell = currentStack.find(c => c.address === sourceVarAddr);
              if (srcCell) srcCell.highlighted = true;
              highlightedAddresses.add(sourceVarAddr);
            } else {
              // Literal assignment
              const parsed = parseInt(rValue);
              if (!isNaN(parsed)) valToAssign = parsed;
              else if (rValue.startsWith("'") && rValue.endsWith("'")) {
                valToAssign = rValue.replace(/'/g, '');
              }
            }

            // Save to memory and stack cell
            memoryValues[varAddress].value = valToAssign;
            if (targetCell) {
              targetCell.value = valToAssign;
              targetCell.displayValue = valToAssign === '0x0' ? 'NULL' : String(valToAssign);
              targetCell.pointsToAddress = isPtr ? String(valToAssign) : null;
              targetCell.highlighted = true;
            }
            highlightedAddresses.add(varAddress);

            stepMsg = `Assigned value '${valToAssign === '0x0' ? 'NULL' : valToAssign}' to '${varName}'.`;
            stepExplanation = isPtr 
              ? `The pointer '${varName}' was updated to hold the address '${valToAssign === '0x0' ? 'NULL' : valToAssign}'. Visually, the pointer arrow updates to target this new location.`
              : `The stack variable '${varName}' is overwritten in place. Previous contents are replaced by ${valToAssign}.`;
          }
        }
      }

      // 3. PRINTF STATEMENTS: printf(...)
      else if (line.startsWith('printf(')) {
        // Simple mock of printf
        const match = line.match(/printf\s*\(\s*"([^"]+)"\s*(,\s*([^)]+))?\)/);
        if (match) {
          let formatStr = match[1];
          const argsStr = match[3] ? match[3].split(',') : [];

          // Process formatting
          for (let a = 0; a < argsStr.length; a++) {
            const arg = argsStr[a].trim();
            let resolvedVal = '';

            // Handle dereference inside printf: e.g. *ptr
            if (arg.startsWith('*') && variables[arg.substring(1).trim()]) {
              const innerVarName = arg.substring(1).trim();
              const ptrAddr = variables[innerVarName].address;
              const ptrVal = memoryValues[ptrAddr]?.value as string;
              resolvedVal = ptrVal ? String(memoryValues[ptrVal]?.value ?? '?') : 'NULL';
            } 
            // Handle regular variable
            else if (variables[arg]) {
              const varAddr = variables[arg].address;
              const v = memoryValues[varAddr]?.value;
              resolvedVal = v === '0x0' ? 'NULL' : String(v);
            } 
            // Handle address of: &x
            else if (arg.startsWith('&') && variables[arg.substring(1).trim()]) {
              resolvedVal = variables[arg.substring(1).trim()].address;
            } else {
              resolvedVal = arg;
            }

            // Replace standard formats %d, %p, %s, %c
            formatStr = formatStr.replace(/%[dpsc]/, resolvedVal);
          }

          // Clean escaped newlines
          const finalPrint = formatStr.replace(/\\n/g, '\n');
          stdout.push(finalPrint);

          stepMsg = `Executed printf() console statement.`;
          stepExplanation = `The output stream printed: "${finalPrint.replace(/\n/g, '\\n')}". \`printf\` outputs formatted values to stdout.`;
        }
      }

      // 4. Fallback statement parser
      else {
        stepMsg = `Executed statement: ${line}`;
        stepExplanation = "This statement executes successfully. Stack and Heap configurations remain unchanged.";
      }

    } catch (err: any) {
      stepError = err.message || "Segmentation Fault (SIGSEGV)";
      stepMsg = `Runtime Crash: ${stepError}`;
      stepExplanation = "C programs do not have safety rails. Doing invalid pointer operations directly crashes the process with a Segmentation Fault (SIGSEGV) or double free trap.";
    }

    // Capture visual highlights of arrows
    // Refresh arrow connections by verifying which cells point where
    updatePointerArrows(currentStack, currentHeap);

    // Add step
    steps.push({
      lineIndex: i,
      stack: cloneCells(currentStack),
      heap: cloneCells(currentHeap),
      stdout: [...stdout],
      statusMessage: stepMsg,
      explanation: stepExplanation,
      error: stepError,
      activeVariables: getVarAddresses(variables)
    });

    // If there's an error, halt further simulation
    if (stepError) {
      break;
    }
  }

  // Check for Memory Leaks on success completion
  const lastStep = steps[steps.length - 1];
  if (lastStep && !lastStep.error) {
    // Check if there are any active allocations left on the heap
    const activeAllocations = currentHeap.filter(c => c.isAllocated);
    if (activeAllocations.length > 0) {
      // Find the names of variables holding these leak addresses to make it incredibly educational!
      const leaks = activeAllocations.map(c => `${c.name} at ${c.address}`).slice(0, 3);
      lastStep.error = `Memory Leak Detected! The program exited but ${activeAllocations.length} cells of Heap memory were not deallocated using free(). Allocations left: [${leaks.join(', ')}...]`;
      lastStep.statusMessage = "Process exited with memory leak warning.";
      lastStep.explanation = "Memory leak! In C, any block allocated on the heap via malloc() must be explicitly deallocated using free() before the program exits, otherwise, it remains occupied in RAM. This causes applications to run out of memory over time.";
    }
  }

  return steps;
}

// Deep clone cells
function cloneCells(cells: MemoryCell[]): MemoryCell[] {
  return cells.map(c => ({
    ...c,
    // Clear highlights for the clone so we can set them newly in the next step
    highlighted: false
  }));
}

// Map variables to addresses
function getVarAddresses(variables: Record<string, { address: string }>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [name, info] of Object.entries(variables)) {
    result[name] = info.address;
  }
  return result;
}

// Update the pointer targets dynamically
function updatePointerArrows(stack: MemoryCell[], heap: MemoryCell[]) {
  const allCells = [...stack, ...heap];
  for (const cell of stack) {
    if (cell.isPointer && cell.value) {
      const valStr = String(cell.value);
      // Find if this is a valid cell address
      const target = allCells.find(c => c.address === valStr);
      if (target) {
        cell.pointsToAddress = target.address;
      } else if (valStr === '0x0' || valStr === 'NULL') {
        cell.pointsToAddress = '0x0';
      } else {
        // Dangling pointer! Point to dead address
        cell.pointsToAddress = 'dangling';
      }
    }
  }
}
