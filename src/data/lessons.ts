/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Lesson } from '../types';

export const lessons: Lesson[] = [
  {
    id: 'lesson1',
    title: '1. Pointers & Memory Addresses',
    subtitle: 'Understanding the & (address-of) operator',
    difficulty: 'Beginner',
    duration: '5 mins',
    description: 'Learn how variables reside in physical memory and how pointers hold their memory addresses.',
    concepts: ['Memory Addresses', 'Stack Frame', 'Pointer Variables', 'Address-Of Operator (&)'],
    snippetId: 'snippet_addresses',
    theoryMarkdown: `
### What is Memory?
In computer architecture, system memory (RAM) is a giant array of sequential storage slots. Each slot is **1 byte** in size and has a unique numerical identifier called a **Memory Address** (typically displayed in hexadecimal format like \`0x7ffd04\`).

When you declare a variable in C:
\`\`\`c
int x = 42;
\`\`\`
The compiler reserves a slot (or several slots) in memory to store that value:
- An \`int\` typically occupies **4 bytes**.
- A \`char\` occupies **1 byte**.
- A pointer occupies **8 bytes** on modern 64-bit operating systems.

### What is a Pointer?
A **pointer** is simply a special variable that stores the **memory address** of another variable instead of a raw value like \`42\` or \`'A'\`.

To create a pointer:
1. Use the asterisk symbol (\`*\`) in the declaration: \`int *p;\` (this reads: *"p is a pointer to an integer"*).
2. Use the **Address-Of Operator** (\`&\`) to fetch the address of an existing variable: \`p = &x;\`.

Look at the visualizer below! Clicking **Next Step** will show you:
- How declaring \`x\` allocates 4 bytes on the **Stack**.
- How assigning \`p = &x\` populates \`p\` with the address of \`x\`.
- **The Arrow Connection**: An arrow drawn directly from \`p\`'s cell pointing to \`x\`'s address!
    `
  },
  {
    id: 'lesson2',
    title: '2. Pointer Dereferencing',
    subtitle: 'Accessing and modifying values via *',
    difficulty: 'Beginner',
    duration: '7 mins',
    description: 'Discover how to read and write variable values indirectly using the dereference operator (*).',
    concepts: ['Dereferencing (*)', 'Indirect Assignment', 'Pointer Types', 'Double Hops'],
    snippetId: 'snippet_dereference',
    theoryMarkdown: `
### What is Dereferencing?
Once a pointer holds the address of a variable, you can access or modify that variable's value remotely. This process is called **dereferencing**, or *"indirection"*.

In C, we use the asterisk operator (\`*\`) before a pointer variable to dereference it:
- **Read**: \`int y = *p;\` (reads: *"get the value stored at the address contained in p"*).
- **Write**: \`*p = 50;\` (reads: *"go to the address stored in p, and write the value 50 into that location"*).

### Visualizing the Asterisk (\`*\`)
The best way to understand dereferencing is to see it as **following the arrow**:
- When you use \`p\`, you refer to the pointer cell itself (which contains the address, e.g., \`0x7ffd04\`).
- When you use \`*p\`, you travel *along* the arrow to the target cell (e.g. \`x\`) and modify its contents directly in-place!

### Dual Meanings of \`*\`
Beginners often find the \`*\` symbol confusing because it has two completely different meanings depending on where it appears:
1. **In a type declaration** (e.g., \`int *p;\`): It means *"this variable is a pointer"*.
2. **In an expression** (e.g., \`*p = 50;\`): It means *"dereference this pointer and access its target cell"*.

Try running the **Pointer Dereferencing** code step-by-step to see \`score\` magically change in memory without writing \`score = 50;\`!
    `
  },
  {
    id: 'lesson3',
    title: '3. Dynamic Allocation (The Heap)',
    subtitle: 'malloc(), calloc(), and free()',
    difficulty: 'Intermediate',
    duration: '10 mins',
    description: 'Learn how to allocate memory dynamically at runtime from the Heap and prevent memory leaks.',
    concepts: ['Stack vs. Heap', 'malloc()', 'Garbage Values', 'free()', 'Memory Leaks'],
    snippetId: 'snippet_dynamic_mem',
    theoryMarkdown: `
### The Stack vs. The Heap
In C, memory is broadly divided into two major segments:
1. **The Stack**:
   - Stores local variables declared inside functions.
   - Super fast, managed automatically by the compiler.
   - Deallocated instantly when functions exit.
   - Fixed size at compile-time.
2. **The Heap**:
   - Used for dynamic memory allocation.
   - Managed entirely by **you** (the programmer) at runtime.
   - Persists until you explicitly return it.
   - Can grow to the size of your system's RAM.

### How to Allocate Heap Memory
To request memory from the Heap, we include \`<stdlib.h>\` and use **\`malloc()\`** (Memory Allocation):
\`\`\`c
int *ptr = malloc(sizeof(int));
\`\`\`
- \`sizeof(int)\` returns the number of bytes required for an integer (4 bytes).
- \`malloc()\` searches the Heap for a free 4-byte block, reserves it, and returns its starting address.
- If successful, \`ptr\` stores that heap address. Visually, \`ptr\` resides on the Stack and points to a cell on the Heap!

### The Golden Rule: Always \`free()\`
In C, there is no garbage collector. If you allocate memory with \`malloc()\` and your program exits (or the pointer goes out of scope) without deallocating it, that memory remains locked in RAM. This is a **Memory Leak**.

To release memory, use:
\`\`\`c
free(ptr);
\`\`\`
This marks the heap block as reusable.

### Best Practice: NULLify Pointers
After calling \`free(ptr);\`, the pointer \`ptr\` still contains the old address! This is called a **Dangling Pointer**. If you accidentally dereference it, your program will crash or corrupt memory. Always set it to \`NULL\` after freeing:
\`\`\`c
ptr = NULL;
\`\`\`
    `
  },
  {
    id: 'lesson4',
    title: '4. Arrays & Pointer Arithmetic',
    subtitle: 'How arrays work under the hood',
    difficulty: 'Intermediate',
    duration: '10 mins',
    description: 'Understand the mathematical link between pointers and arrays, and how pointer addition works.',
    concepts: ['Array Decay', 'Pointer Arithmetic', 'Stride Size', 'Bracket Syntax []'],
    snippetId: 'snippet_pointer_arithmetic',
    theoryMarkdown: `
### Arrays are Pointers in Disguise
In C, the name of an array acts as a pointer to its first element:
\`\`\`c
int arr[3];
\`\`\`
Here, \`arr\` represents the address of \`arr[0]\`! When you pass an array to a function, it decays into a pointer.

### Bracket Syntax is Sugar
When you write \`arr[1] = 20;\`, the compiler converts it into pointer arithmetic and a dereference:
\`\`\`c
*(arr + 1) = 20;
\`\`\`
This means: *"calculate the address 1 offset away from arr, and dereference it to write 20."*

### Pointer Arithmetic & Types
Adding \`1\` to a pointer does NOT add 1 single byte. Instead, it adds \`1 * sizeof(type)\` bytes!
- If \`p\` is an \`int*\` at address \`0x55b100\`, \`p + 1\` points to \`0x55b104\` (moves 4 bytes).
- If \`p\` is a \`char*\` at address \`0x55b100\`, \`p + 1\` points to \`0x55b101\` (moves 1 byte).
- If \`p\` is a \`double*\` at address \`0x55b100\`, \`p + 1\` points to \`0x55b108\` (moves 8 bytes).

This is called **Pointer Stride**. It ensures that incrementing a pointer always moves it to the very next element in the array, regardless of the data type size.
    `
  },
  {
    id: 'lesson5',
    title: '5. Common Pointer Bugs',
    subtitle: 'Dangling pointers, memory leaks, and crashes',
    difficulty: 'Advanced',
    duration: '8 mins',
    description: 'Interact with classic C memory bugs and observe how they crash or corrupt a program visually.',
    concepts: ['Dangling Pointers', 'Use-After-Free', 'Double Free', 'Segmentation Faults'],
    snippetId: 'snippet_pointer_bugs',
    theoryMarkdown: `
### Common Trap 1: Use-After-Free
A Use-After-Free bug happens when a program dereferences a pointer that was already freed:
\`\`\`c
int *p = malloc(4);
free(p);
*p = 100; // CRASH! Use-After-Free
\`\`\`
Even though \`free(p)\` returned the memory to the system, \`p\` still holds the stale address. Accessing it is a severe security vulnerability and causes instant segmentation faults on protected operating systems.

### Common Trap 2: Double Free
Double Free occurs when you call \`free()\` on the same address twice without an intervening allocation:
\`\`\`c
int *p = malloc(4);
free(p);
free(p); // CRASH! Double Free Detected
\`\`\`
This corrupts the memory allocator's internal metadata tables, leading to unpredictable crashes and exploits.

### Common Trap 3: Memory Leaks
A memory leak happens when heap memory is allocated but never freed, and all pointers reference to that address are lost or overwritten:
\`\`\`c
int *p = malloc(4);
p = malloc(4); // Leak! The address of the first allocation is lost forever.
\`\`\`
Because the first address is forgotten, we can never call \`free()\` on it. Visualizing this makes it clear: a orphan heap block floating without any pointers targeting it!
    `
  }
];

export const defaultSnippets: Record<string, string> = {
  snippet_addresses: `// Lesson 1: Memory Addresses and Pointers
#include <stdio.h>

int main() {
    int x = 42;
    int y = 100;
    
    // Declare pointer 'p' and assign it x's address
    int *p = &x;
    
    // Print the values and address connections
    printf("x value is %d\\n", x);
    printf("y value is %d\\n", y);
    printf("p points to address %p\\n", p);
    
    return 0;
}`,

  snippet_dereference: `// Lesson 2: Pointer Dereferencing (* operator)
#include <stdio.h>

int main() {
    int score = 10;
    
    // Declare pointer 'p' pointing to 'score'
    int *p = &score;
    
    // Modify score's value via dereferencing!
    *p = 50;
    
    // Print the updated value
    printf("score is now %d\\n", score);
    
    return 0;
}`,

  snippet_dynamic_mem: `// Lesson 3: Dynamic Memory (Heap Allocation)
#include <stdlib.h>
#include <stdio.h>

int main() {
    // Allocate 4 bytes of integer space on the Heap
    int *ptr = malloc(sizeof(int));
    
    // Dereference to write a value on the Heap
    *ptr = 250;
    printf("Heap value is %d\\n", *ptr);
    
    // Crucial: Free the heap memory block
    free(ptr);
    
    // Best practice: Nullify the pointer
    ptr = NULL;
    
    return 0;
}`,

  snippet_pointer_arithmetic: `// Lesson 4: Arrays and Pointer Arithmetic
#include <stdlib.h>
#include <stdio.h>

int main() {
    // Allocate heap space for 3 integers (12 bytes)
    int *arr = malloc(sizeof(int) * 3);
    
    // Assign values using bracket notation
    arr[0] = 10;
    
    // Assign values using pointer arithmetic notation!
    *(arr + 1) = 20;
    arr[2] = 30;
    
    printf("arr[0] = %d\\n", arr[0]);
    printf("arr[1] = %d\\n", arr[1]);
    printf("arr[2] = %d\\n", arr[2]);
    
    // Free the entire array block
    free(arr);
    
    return 0;
}`,

  snippet_pointer_bugs: `// Lesson 5: Memory Bugs (Uncomment crash triggers to experiment!)
#include <stdlib.h>
#include <stdio.h>

int main() {
    int *p = malloc(sizeof(int));
    *p = 99;
    
    // Deallocate memory block
    free(p);
    
    // BUG TRIGGER: Use-After-Free crash!
    // (Uncomment the line below to trigger a Segfault)
    *p = 100;
    
    // BUG TRIGGER: Double Free! 
    // (Uncomment the line below to trigger double free crash)
    // free(p);
    
    return 0;
}`
};
