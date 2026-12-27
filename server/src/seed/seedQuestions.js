import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Question from "../models/Question.js";

const questions = [
  // Frontend - Easy (3)
  {
    text: "What is the difference between let, const, and var in JavaScript?",
    role: "frontend",
    difficulty: "easy",
    type: "theory",
    topic: "JavaScript Basics",
    idealPoints: [
      "Function scope (var) vs block scope (let, const)",
      "Hoisting and temporal dead zone",
      "Reassignment rules for const",
    ],
  },
  {
    text: "Explain the CSS box model and how box-sizing: border-box changes it.",
    role: "frontend",
    difficulty: "easy",
    type: "theory",
    topic: "CSS",
    idealPoints: [
      "Content, padding, border, margin layers",
      "Default content-box width/height calculation",
      "border-box includes padding and border in width/height",
    ],
  },
  {
    text: "What is the Virtual DOM in React and why does it help performance?",
    role: "frontend",
    difficulty: "easy",
    type: "theory",
    topic: "React",
    idealPoints: [
      "In-memory representation of the real DOM",
      "Diffing / reconciliation algorithm",
      "Batched minimal real DOM updates",
    ],
  },

  // Frontend - Medium (3)
  {
    text: "Explain how event delegation works in the browser and give a practical use case.",
    role: "frontend",
    difficulty: "medium",
    type: "theory",
    topic: "DOM Events",
    idealPoints: [
      "Event bubbling phase",
      "Single listener on parent element using event.target",
      "Memory efficiency and dynamic child elements",
    ],
  },
  {
    text: "When should you use useMemo and useCallback in React, and what are the trade-offs?",
    role: "frontend",
    difficulty: "medium",
    type: "theory",
    topic: "React Hooks",
    idealPoints: [
      "Memoizing expensive calculations vs function references",
      "Referential equality for memoized child components",
      "Memory and comparison overhead of overuse",
    ],
  },
  {
    text: "Write a JavaScript function debounce(fn, delay) that delays invoking fn until after delay ms have passed since the last call.",
    role: "frontend",
    difficulty: "medium",
    type: "coding",
    topic: "JavaScript Patterns",
    idealPoints: [
      "Uses closure to hold timer ID",
      "Clears previous timer on repeated calls",
      "Preserves arguments and this context",
    ],
  },

  // Frontend - Hard (3)
  {
    text: "How does the browser rendering pipeline work from receiving HTML to painting pixels?",
    role: "frontend",
    difficulty: "hard",
    type: "theory",
    topic: "Web Performance",
    idealPoints: [
      "DOM and CSSOM construction into render tree",
      "Layout (reflow), paint, and composite layers",
      "Cost of layout thrashing and GPU-accelerated transforms",
    ],
  },
  {
    text: "Explain React reconciliation keys and why array index keys can cause subtle bugs.",
    role: "frontend",
    difficulty: "hard",
    type: "theory",
    topic: "React Internals",
    idealPoints: [
      "Keys identify element identity across renders",
      "State mismatch on reorder, insert, or delete",
      "Stable unique IDs as best practice",
    ],
  },
  {
    text: "Implement a JavaScript function flatten(arr, depth = 1) that flattens a nested array up to the specified depth without using Array.prototype.flat.",
    role: "frontend",
    difficulty: "hard",
    type: "coding",
    topic: "JavaScript Algorithms",
    idealPoints: [
      "Recursive or iterative stack approach",
      "Stops flattening when depth reaches 0",
      "Handles empty arrays and mixed types cleanly",
    ],
  },

  // Backend - Easy (3)
  {
    text: "What is the difference between HTTP GET, POST, PUT, PATCH, and DELETE methods?",
    role: "backend",
    difficulty: "easy",
    type: "theory",
    topic: "REST APIs",
    idealPoints: [
      "CRUD mapping for each HTTP method",
      "Idempotency and safety concepts",
      "PUT full replacement vs PATCH partial update",
    ],
  },
  {
    text: "What is middleware in Express.js and how does the next() function work?",
    role: "backend",
    difficulty: "easy",
    type: "theory",
    topic: "Express.js",
    idealPoints: [
      "Functions with access to req, res, and next",
      "Sequential execution pipeline",
      "Error-handling middleware with 4 arguments",
    ],
  },
  {
    text: "Why should passwords be hashed instead of encrypted or stored in plain text?",
    role: "backend",
    difficulty: "easy",
    type: "theory",
    topic: "Security",
    idealPoints: [
      "Hashing is one-way vs encryption is reversible",
      "Unique per-user salt prevents rainbow table attacks",
      "Slow adaptive algorithms like bcrypt or Argon2",
    ],
  },

  // Backend - Medium (3)
  {
    text: "Explain how JWT authentication works and discuss its pros and cons compared to server-side sessions.",
    role: "backend",
    difficulty: "medium",
    type: "theory",
    topic: "Authentication",
    idealPoints: [
      "Header, payload, and signature structure",
      "Stateless verification and horizontal scaling",
      "Token revocation and expiration challenges",
    ],
  },
  {
    text: "What are database indexes in MongoDB, and when can adding too many indexes hurt performance?",
    role: "backend",
    difficulty: "medium",
    type: "theory",
    topic: "MongoDB",
    idealPoints: [
      "B-tree lookup speed vs full collection scan",
      "Compound index key order (ESR rule)",
      "Write overhead and extra disk/RAM usage",
    ],
  },
  {
    text: "Write an Express middleware function rateLimiter(maxRequests, windowMs) that limits requests per IP in memory.",
    role: "backend",
    difficulty: "medium",
    type: "coding",
    topic: "Node.js & Express",
    idealPoints: [
      "Tracks IP request counts and window reset timestamps",
      "Returns HTTP 429 when limit exceeded",
      "Calls next() when within allowed limit",
    ],
  },

  // Backend - Hard (3)
  {
    text: "How does the Node.js event loop handle asynchronous I/O, microtasks, and CPU-bound tasks?",
    role: "backend",
    difficulty: "hard",
    type: "theory",
    topic: "Node.js Internals",
    idealPoints: [
      "Phases: timers, poll, check, close callbacks",
      "process.nextTick and Promise microtask priority",
      "Worker threads or offloading for CPU-heavy work",
    ],
  },
  {
    text: "How would you design idempotent API endpoints for handling payment retries safely?",
    role: "backend",
    difficulty: "hard",
    type: "theory",
    topic: "API Design",
    idealPoints: [
      "Client-generated Idempotency-Key header",
      "Storing request state and response in DB/Redis",
      "Atomic locking to prevent concurrent double execution",
    ],
  },
  {
    text: "Write a Node.js async helper withRetry(fn, retries, delayMs) that retries a failing promise with exponential backoff.",
    role: "backend",
    difficulty: "hard",
    type: "coding",
    topic: "Async JavaScript",
    idealPoints: [
      "Loops or recurses up to retries count",
      "Doubles delay on each failed attempt",
      "Re-throws the final error once retries are exhausted",
    ],
  },

  // Fullstack - Easy (3)
  {
    text: "What is CORS, why do browsers enforce it, and how do you configure it in a MERN app?",
    role: "fullstack",
    difficulty: "easy",
    type: "theory",
    topic: "Web Security",
    idealPoints: [
      "Same-origin policy protection",
      "Access-Control-Allow-Origin and preflight OPTIONS requests",
      "Configuring allowed origins and credentials in Express",
    ],
  },
  {
    text: "Walk through what happens when a user submits a login form in a React + Express + MongoDB app.",
    role: "fullstack",
    difficulty: "easy",
    type: "theory",
    topic: "Architecture",
    idealPoints: [
      "Client validation and HTTP POST request",
      "Server validation, DB lookup, bcrypt password compare",
      "JWT issuance and client-side session persistence",
    ],
  },
  {
    text: "What is the difference between environment variables in Node.js and Vite frontend builds?",
    role: "fullstack",
    difficulty: "easy",
    type: "theory",
    topic: "Configuration",
    idealPoints: [
      "Server secrets stay on backend runtime",
      "VITE_ variables are bundled and publicly visible in client JS",
      "Never store API secrets or JWT keys in frontend env files",
    ],
  },

  // Fullstack - Medium (3)
  {
    text: "How would you handle pagination and filtering cleanly across a React frontend and a MongoDB backend?",
    role: "fullstack",
    difficulty: "medium",
    type: "theory",
    topic: "Data Fetching",
    idealPoints: [
      "Query params for page, limit, sort, and filters",
      "Offset (skip/limit) vs cursor-based pagination",
      "URL search params synchronization and loading states",
    ],
  },
  {
    text: "Where should you store authentication tokens on the web: localStorage vs HttpOnly cookies?",
    role: "fullstack",
    difficulty: "medium",
    type: "theory",
    topic: "Security",
    idealPoints: [
      "XSS exposure risk of localStorage",
      "CSRF protection needed for cookies (SameSite, CSRF token)",
      "Secure and HttpOnly cookie attributes",
    ],
  },
  {
    text: "Write a clean helper function groupBy(items, key) that groups an array of objects by a given property name or callback.",
    role: "fullstack",
    difficulty: "medium",
    type: "coding",
    topic: "JavaScript",
    idealPoints: [
      "Handles string property key or function selector",
      "Builds grouped object using reduce",
      "Handles empty arrays without errors",
    ],
  },

  // Fullstack - Hard (3)
  {
    text: "How would you design a scalable real-time notification system for a web application?",
    role: "fullstack",
    difficulty: "hard",
    type: "theory",
    topic: "System Design",
    idealPoints: [
      "WebSockets vs SSE vs polling trade-offs",
      "Pub/sub broker (e.g., Redis) for multiple server instances",
      "Persistence, read status, and reconnection handling",
    ],
  },
  {
    text: "How do you prevent race conditions when two users update the same resource at the same time?",
    role: "fullstack",
    difficulty: "hard",
    type: "theory",
    topic: "Concurrency",
    idealPoints: [
      "Optimistic locking with version numbers (__v)",
      "Atomic MongoDB update operators ($inc, conditional updates)",
      "Conflict resolution (HTTP 409) and client retry UX",
    ],
  },
  {
    text: "Write a JavaScript function parseQueryString(url) that parses query parameters into an object, handling repeated keys as arrays and URL decoding.",
    role: "fullstack",
    difficulty: "hard",
    type: "coding",
    topic: "Web Utilities",
    idealPoints: [
      "Extracts query portion safely (ignoring hash fragment)",
      "Decodes keys and values with decodeURIComponent",
      "Converts duplicate keys into arrays",
    ],
  },

  // DSA - Easy (3)
  {
    text: "What is the difference between an array and a linked list in terms of memory layout and time complexity?",
    role: "dsa",
    difficulty: "easy",
    type: "theory",
    topic: "Data Structures",
    idealPoints: [
      "Contiguous memory vs pointer-linked nodes",
      "O(1) random access in arrays vs O(n) traversal in linked lists",
      "Insertion/deletion trade-offs",
    ],
  },
  {
    text: "Given an array of integers and a target sum, write a function twoSum(nums, target) that returns indices of the two numbers adding up to target.",
    role: "dsa",
    difficulty: "easy",
    type: "coding",
    topic: "Hash Maps",
    idealPoints: [
      "Uses a Map/object for complement lookup",
      "O(n) time and O(n) space complexity",
      "Avoids reusing the same index twice",
    ],
  },
  {
    text: "Write a function isValidParentheses(s) that determines whether a string containing (), {}, and [] is balanced.",
    role: "dsa",
    difficulty: "easy",
    type: "coding",
    topic: "Stacks",
    idealPoints: [
      "Uses a stack to track open brackets",
      "Matches closing brackets against stack top",
      "Checks stack is empty at the end",
    ],
  },

  // DSA - Medium (3)
  {
    text: "Explain the sliding window technique and mention two problems where it reduces complexity from O(n^2) to O(n).",
    role: "dsa",
    difficulty: "medium",
    type: "theory",
    topic: "Algorithms",
    idealPoints: [
      "Fixed-size vs variable-size windows",
      "Maintaining window invariants incrementally",
      "Examples like longest substring without repeats or max sum subarray",
    ],
  },
  {
    text: "Write a function lengthOfLongestSubstring(s) to find the length of the longest substring without repeating characters.",
    role: "dsa",
    difficulty: "medium",
    type: "coding",
    topic: "Sliding Window",
    idealPoints: [
      "Tracks last seen index or Set of characters",
      "Moves left pointer forward when duplicate found",
      "O(n) time complexity",
    ],
  },
  {
    text: "Write a function mergeIntervals(intervals) that merges all overlapping [start, end] intervals.",
    role: "dsa",
    difficulty: "medium",
    type: "coding",
    topic: "Sorting & Intervals",
    idealPoints: [
      "Sorts intervals by start time",
      "Merges overlapping intervals by updating max end",
      "O(n log n) time due to sorting",
    ],
  },

  // DSA - Hard (3)
  {
    text: "Compare Dijkstra's algorithm and BFS for shortest path problems, including their time complexities and constraints.",
    role: "dsa",
    difficulty: "hard",
    type: "theory",
    topic: "Graphs",
    idealPoints: [
      "BFS for unweighted graphs in O(V + E)",
      "Dijkstra with min-heap for non-negative weights in O((V + E) log V)",
      "Negative edge weight limitation",
    ],
  },
  {
    text: "Explain dynamic programming memoization vs tabulation and how to recognize overlapping subproblems.",
    role: "dsa",
    difficulty: "hard",
    type: "theory",
    topic: "Dynamic Programming",
    idealPoints: [
      "Optimal substructure and overlapping subproblems",
      "Top-down recursion + cache vs bottom-up iterative table",
      "Stack overflow and space optimization trade-offs",
    ],
  },
  {
    text: "Implement an LRUCache class with get(key) and put(key, value) operations running in O(1) average time.",
    role: "dsa",
    difficulty: "hard",
    type: "coding",
    topic: "Data Structure Design",
    idealPoints: [
      "Uses Map order or doubly linked list + hash map",
      "Moves accessed key to most recently used position",
      "Evicts least recently used entry when capacity is exceeded",
    ],
  },

  // HR - Easy (3)
  {
    text: "Tell me about yourself and what motivated you to pursue software development.",
    role: "hr",
    difficulty: "easy",
    type: "theory",
    topic: "Introduction",
    idealPoints: [
      "Concise present-past-future structure",
      "Highlights relevant projects or skills",
      "Clear enthusiasm tied to the target role",
    ],
  },
  {
    text: "What are your biggest strengths and one area you are actively working to improve?",
    role: "hr",
    difficulty: "easy",
    type: "theory",
    topic: "Self-Awareness",
    idealPoints: [
      "Strength backed by a real example",
      "Honest growth area (not a disguised strength)",
      "Concrete steps taken to improve",
    ],
  },
  {
    text: "Where do you see yourself growing professionally over the next two to three years?",
    role: "hr",
    difficulty: "easy",
    type: "theory",
    topic: "Career Goals",
    idealPoints: [
      "Realistic technical and ownership milestones",
      "Alignment with the company or role",
      "Commitment to continuous learning",
    ],
  },

  // HR - Medium (3)
  {
    text: "Describe a challenging bug or technical roadblock you faced and how you solved it.",
    role: "hr",
    difficulty: "medium",
    type: "theory",
    topic: "Problem Solving",
    idealPoints: [
      "Structured STAR story format",
      "Systematic debugging approach",
      "Measurable outcome and lesson learned",
    ],
  },
  {
    text: "Tell me about a time you disagreed with a teammate or mentor. How did you handle it?",
    role: "hr",
    difficulty: "medium",
    type: "theory",
    topic: "Teamwork",
    idealPoints: [
      "Respectful, objective communication",
      "Data- or requirement-driven discussion",
      "Constructive resolution and preserved relationship",
    ],
  },
  {
    text: "How do you prioritize tasks when multiple features or deadlines compete for your attention?",
    role: "hr",
    difficulty: "medium",
    type: "theory",
    topic: "Time Management",
    idealPoints: [
      "Assesses impact, urgency, and dependencies",
      "Proactive communication with stakeholders",
      "Breaks work into realistic milestones",
    ],
  },

  // HR - Hard (3)
  {
    text: "Describe a project that did not go as planned or failed to meet expectations. What did you take ownership of?",
    role: "hr",
    difficulty: "hard",
    type: "theory",
    topic: "Ownership",
    idealPoints: [
      "Takes accountability without blaming others",
      "Identifies root cause clearly",
      "Applied process or engineering improvements afterward",
    ],
  },
  {
    text: "How do you handle receiving critical feedback on code or work you spent a lot of effort on?",
    role: "hr",
    difficulty: "hard",
    type: "theory",
    topic: "Growth Mindset",
    idealPoints: [
      "Separates ego from code quality",
      "Asks clarifying questions and evaluates objectively",
      "Uses feedback to raise future standards",
    ],
  },
  {
    text: "Tell me about a time you had to learn an unfamiliar technology quickly under tight time constraints.",
    role: "hr",
    difficulty: "hard",
    type: "theory",
    topic: "Adaptability",
    idealPoints: [
      "Focused learning strategy (docs, small prototypes)",
      "Delivered working result on schedule",
      "Shared learnings or documentation with the team",
    ],
  },
];

const seedQuestions = async () => {
  try {
    await connectDB();

    const ops = questions.map((question) => ({
      updateOne: {
        filter: { text: question.text, role: question.role },
        update: { $set: question },
        upsert: true,
      },
    }));

    const result = await Question.bulkWrite(ops);
    const total = await Question.countDocuments();
    const codingCount = await Question.countDocuments({ type: "coding" });

    console.log(
      `Seed complete: ${result.upsertedCount} inserted, ${result.modifiedCount} updated.`
    );
    console.log(`Total questions in DB: ${total} (coding: ${codingCount})`);
  } catch (error) {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedQuestions();
