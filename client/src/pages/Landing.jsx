import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { Button } from "../components/ui/Button.jsx";
import { MotionButton } from "../components/ui/MotionButton.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { SectionReveal } from "../animation/SectionReveal.jsx";
import { Stagger } from "../components/ui/Stagger.jsx";
import { MOTION_LEVEL, DURATION, EASE } from "../animation/motion-config.js";

const FEATURES = [
  {
    title: "Structured Mock Sessions",
    description:
      "Practice technical and behavioral rounds tailored to your target role and experience level.",
  },
  {
    title: "Actionable AI Feedback",
    description:
      "Receive clear breakdowns on clarity, technical depth, and communication after every answer.",
  },
  {
    title: "Track Your Progress",
    description:
      "Review past sessions and watch your confidence and interview scores improve over time.",
  },
];

const STEPS = [
  {
    title: "Choose your round",
    description:
      "Pick a role, difficulty, company track, and interview mode. Theory questions allow voice dictation; coding rounds use a full editor.",
  },
  {
    title: "Answer under time pressure",
    description:
      "Each question has a timer (2 min theory, 10 min coding). Submit when ready, or it auto-submits on timeout.",
  },
  {
    title: "Get AI-evaluated feedback",
    description:
      "Every answer is scored on clarity and technical depth, with strengths, improvements, and an ideal answer to compare against.",
  },
];

const glowVariants = {
  hidden: { opacity: 0.3, scale: 0.9 },
  visible: {
    opacity: 0.5,
    scale: 1,
    transition: {
      duration: 4,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

const pillarVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 6,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

const heroVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, delay: i * 0.2, ease: [0.23, 1, 0.32, 1] },
  }),
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.23, 1, 0.32, 1] },
  },
};

const Landing = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const rm = useReducedMotion();
  const [intro, setIntro] = useState(() => {
    if (typeof window === "undefined") return false;
    return !localStorage.getItem("interviewai_intro_seen");
  });

  useEffect(() => {
    if (!intro) return;
    const t = setTimeout(() => {
      setIntro(false);
      try {
        localStorage.setItem("interviewai_intro_seen", "1");
      } catch {
        // localStorage unavailable; ignore.
      }
    }, 1400); // under 1.5s
    return () => clearTimeout(t);
  }, [intro]);

  const dismissIntro = () => {
    setIntro(false);
    try {
      localStorage.setItem("interviewai_intro_seen", "1");
    } catch {
      // ignore
    }
  };

  return (
    <main className="relative overflow-hidden">
      {intro && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2 }}
          onClick={dismissIntro}
          className="pointer-events-none fixed top-0 left-0 right-0 z-[80] flex justify-center pt-4 sm:pt-6"
        >
          <motion.div
            whileTap={{ scale: 0.95 }}
            onClick={(e) => {
              e.stopPropagation();
              dismissIntro();
            }}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300 cursor-pointer transition hover:bg-indigo-500/20"
          >
            <span className="h-3 w-3 rounded-full bg-indigo-400 animate-pulse" />
            Welcome to InterviewAI
          </motion.div>
        </motion.div>
      )}
      {/* Hero background — one light-pillar visual moment, CSS transform/opacity only */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[56rem] w-[2rem] bg-gradient-to-b from-indigo-500/10 via-transparent to-indigo-500/10 rounded-full blur-[24px]"
          animate={rm ? { opacity: 0.15 } : pillarVariants}
          initial="hidden"
        />
        <motion.div
          className="absolute top-1/4 left-2/3 -translate-x-1/2 h-[40rem] w-[1.5rem] bg-gradient-to-b from-violet-500/8 via-transparent to-violet-500/8 rounded-full blur-[20px]"
          style={{ animationDelay: "1s" }}
          animate={rm ? { opacity: 0.1 } : pillarVariants}
          initial="hidden"
        />
        <motion.div
          className="absolute top-1/3 left-1/4 -translate-x-1/2 h-[34rem] w-[1.5rem] bg-gradient-to-b from-emerald-500/6 via-transparent to-emerald-500/6 rounded-full blur-[18px]"
          style={{ animationDelay: "2s" }}
          animate={rm ? { opacity: 0.08 } : pillarVariants}
          initial="hidden"
        />
        {/* Ambient glow blob */}
        <motion.div
          className="absolute inset-x-0 -top-40 -z-10 flex justify-center blur-3xl"
          variants={glowVariants}
          initial="hidden"
          animate="visible"
          style={rm ? { opacity: 0.1 } : undefined}
        >
          <div className="h-[26rem] w-[48rem] rounded-full bg-gradient-to-tr from-indigo-600/20 via-violet-600/10 to-slate-950" />
        </motion.div>
        {/* Diagonal light shimmer sweep */}
        <div
          className="absolute inset-0 -z-10 overflow-hidden"
          style={rm ? { display: "none" } : undefined}
        >
          <div
            className="absolute top-0 left-0 h-full w-full bg-[linear-gradient(-18deg,transparent_0%,rgba(99,102,241,0.06)_45%,transparent_90%)] [mask-image:linear-gradient(to_right,transparent_0%,black_20%,black_80%,transparent_100%)] [animation:beam-sweep_8s_linear_infinite] pointer-events-none"
          />
        </div>
      </div>

      <section className="mx-auto flex max-w-page-lg flex-col items-center px-4 pb-20 pt-20 text-center sm:px-6 sm:pt-28">
        <motion.div
          variants={heroVariants}
          initial="hidden"
          animate="visible"
          custom={0}
        >
          <Badge variant="primary" className="text-xs">
            AI-Powered Interview Preparation
          </Badge>
        </motion.div>

        <motion.div
          variants={heroVariants}
          initial="hidden"
          animate="visible"
          custom={1}
        >
          <h1 className="mt-6 max-w-2xl text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Ace your next interview with{" "}
            <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
              InterviewAI
            </span>
          </h1>
        </motion.div>

        <motion.div
          variants={heroVariants}
          initial="hidden"
          animate="visible"
          custom={2}
        >
          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Prepare smarter with realistic mock interviews, instant AI feedback,
            and guided improvement designed to help you land your dream role.
          </p>
        </motion.div>

        <motion.div
          variants={heroVariants}
          initial="hidden"
          animate="visible"
          custom={3}
        >
          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:justify-center">
            {user ? (
              <MotionButton variant="primary" size="lg" onClick={() => navigate("/dashboard")}>
                Go to Dashboard
              </MotionButton>
            ) : (
              <>
                <MotionButton variant="primary" size="lg" onClick={() => navigate("/register")}>
                  Create Free Account
                </MotionButton>
                <MotionButton variant="outline" size="lg" onClick={() => navigate("/login")}>
                  Sign In
                </MotionButton>
              </>
            )}
          </div>
        </motion.div>
      </section>

      {/* How It Works — staged reveal story */}
      <SectionReveal
        variant="fade"
        level={MOTION_LEVEL.STANDARD}
        once
        className="py-20 border-t border-slate-900/50"
      >
        <div className="mx-auto max-w-page-lg px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              How it works
            </h2>
            <p className="mt-3 text-sm text-slate-400 max-w-md mx-auto">
              Structured rounds, timed answers, and real AI evaluation — no
              fluff, no fabricated scores.
            </p>
          </div>
          <Stagger level={MOTION_LEVEL.STANDARD} spacing={0.1}>
            {STEPS.map((step) => (
              <motion.div
                key={step.title}
                variants={cardVariants}
                initial="hidden"
                animate="visible"
                className="text-left"
              >
                <Card hover className="text-left">
                  <h3 className="text-base font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    {step.description}
                  </p>
                </Card>
              </motion.div>
            ))}
          </Stagger>
        </div>
      </SectionReveal>

      {/* Features bento */}
      <SectionReveal
        variant="fade"
        level={MOTION_LEVEL.STANDARD}
        once
        className="py-20 border-t border-slate-900/50"
      >
        <div className="mx-auto max-w-page-lg px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Built for real preparation
            </h2>
          </div>
          <Stagger level={MOTION_LEVEL.STANDARD} spacing={0.08}>
            {FEATURES.map((feature) => (
              <motion.div
                key={feature.title}
                variants={cardVariants}
                initial="hidden"
                animate="visible"
                className="text-left will-transform"
              >
                <Card hover className="text-left">
                  <h3 className="text-base font-semibold text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    {feature.description}
                  </p>
                </Card>
              </motion.div>
            ))}
          </Stagger>
        </div>
      </SectionReveal>

      {/* Footer reveal */}
      <SectionReveal
        variant="fade"
        level={MOTION_LEVEL.SUBTLE}
        once
        className="border-t border-slate-900/50 bg-slate-950/80"
      >
        <footer className="mx-auto max-w-page-lg px-4 py-12 sm:px-6 text-center text-xs text-slate-500">
          <p className="mb-2">InterviewAI — AI mock interview platform.</p>
          <p>Practice. Get evaluated. Improve.</p>
        </footer>
      </SectionReveal>
    </main>
  );
};

export default Landing;
