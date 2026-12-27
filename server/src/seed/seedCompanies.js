import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Company from "../models/Company.js";

const companies = [
  {
    name: "Google",
    slug: "google",
    description:
      "Heavy emphasis on algorithmic rigor, scalability, clean abstractions, and clear problem-solving communication.",
    focusTopics: [
      "Graphs",
      "Dynamic Programming",
      "Data Structure Design",
      "System Design",
      "Web Performance",
    ],
    rounds: [
      "Online Assessment",
      "Technical Phone Screen",
      "2-3 Coding & DSA Rounds",
      "System Design",
      "Googleyness & Leadership",
    ],
    difficultyBias: "hard",
    tips: [
      "Clarify constraints and edge cases before writing code.",
      "Always analyze time and space complexity and push for optimal bounds.",
      "Think aloud cleanly so the interviewer can follow your trade-offs.",
    ],
  },
  {
    name: "Amazon",
    slug: "amazon",
    description:
      "Balances practical DSA, distributed backend design, and Leadership Principles behavioral storytelling.",
    focusTopics: [
      "Sliding Window",
      "Sorting & Intervals",
      "API Design",
      "Ownership",
      "Concurrency",
    ],
    rounds: [
      "Online Assessment",
      "Technical Coding Round",
      "Low-Level / High-Level Design",
      "Bar Raiser (Leadership Principles)",
    ],
    difficultyBias: "medium",
    tips: [
      "Structure behavioral stories with STAR and include measurable impact.",
      "Tie ownership and customer obsession into real project decisions.",
      "Prefer clean, maintainable, production-ready code over clever tricks.",
    ],
  },
  {
    name: "Microsoft",
    slug: "microsoft",
    description:
      "Focuses on strong CS fundamentals, readable code, collaborative problem solving, and growth mindset.",
    focusTopics: [
      "Data Structures",
      "Node.js Internals",
      "React Internals",
      "Hash Maps",
      "Growth Mindset",
    ],
    rounds: [
      "Online Coding Test",
      "Technical Round 1 (DSA)",
      "Technical Round 2 (System / Web)",
      "As-Appropriate (Hiring Manager)",
    ],
    difficultyBias: "medium",
    tips: [
      "Write modular code with clear naming and dry-run it with sample inputs.",
      "Stay receptive to hints and adapt your approach thoughtfully.",
      "Connect past bugs or feedback to concrete engineering lessons.",
    ],
  },
  {
    name: "TCS",
    slug: "tcs",
    description:
      "Tests core programming fundamentals, web basics, database concepts, and concise communication.",
    focusTopics: [
      "JavaScript Basics",
      "REST APIs",
      "Data Structures",
      "Introduction",
      "Problem Solving",
    ],
    rounds: [
      "Aptitude & Coding Test",
      "Technical Interview",
      "Managerial Round",
      "HR Interview",
    ],
    difficultyBias: "easy",
    tips: [
      "Revise core fundamentals clearly: arrays, linked lists, HTTP, and OOP.",
      "Be prepared to walk through every project listed on your resume.",
      "Keep answers structured, polite, and concise.",
    ],
  },
  {
    name: "Infosys",
    slug: "infosys",
    description:
      "Evaluates conceptual clarity across web engineering, databases, debugging, and team adaptability.",
    focusTopics: [
      "CSS",
      "Express.js",
      "MongoDB",
      "Security",
      "Teamwork",
    ],
    rounds: [
      "Online Assessment",
      "Technical Interview",
      "Behavioral / HR Discussion",
    ],
    difficultyBias: "easy",
    tips: [
      "Explain why a concept matters, not just its textbook definition.",
      "Review authentication, REST status codes, and basic SQL/NoSQL indexing.",
      "Highlight how you learn unfamiliar tools quickly in a team.",
    ],
  },
  {
    name: "Startup",
    slug: "startup",
    description:
      "Prioritizes hands-on product thinking, full-stack shipping speed, debugging pragmatism, and ownership.",
    focusTopics: [
      "Architecture",
      "React Hooks",
      "JavaScript Patterns",
      "Data Fetching",
      "Time Management",
    ],
    rounds: [
      "Founder / Intro Call",
      "Practical Full-Stack / Coding Round",
      "System & Product Architecture",
      "Culture & Ownership Chat",
    ],
    difficultyBias: "medium",
    tips: [
      "Focus on pragmatic trade-offs and shipping reliable features fast.",
      "Be ready to discuss end-to-end flows from React UI down to MongoDB indexes.",
      "Show curiosity about product impact, not just isolated algorithms.",
    ],
  },
];

const seedCompanies = async () => {
  try {
    await connectDB();

    const ops = companies.map((company) => ({
      updateOne: {
        filter: { slug: company.slug },
        update: { $set: company },
        upsert: true,
      },
    }));

    const result = await Company.bulkWrite(ops);
    const total = await Company.countDocuments();

    console.log(
      `Company seed complete: ${result.upsertedCount} inserted, ${result.modifiedCount} updated.`
    );
    console.log(`Total companies in DB: ${total}`);
  } catch (error) {
    console.error(`Company seed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedCompanies();
