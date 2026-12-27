import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button.jsx";
import { Card } from "../components/ui/Card.jsx";
import { useReducedMotion } from "framer-motion";

const NotFound = () => {
  const rm = useReducedMotion();

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-page-md items-center px-4 py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={rm ? { duration: 0.01 } : { duration: 0.5 }}
        className="max-w-sm text-center"
      >
        <Card className="p-8 sm:p-12">
          <p className="text-6xl font-bold tracking-tight text-indigo-400">
            404
          </p>
          <h1 className="mt-3 text-2xl font-bold text-white">
            Page not found
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="md" asChild>
              <Link to="/">Go Home</Link>
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link to="/dashboard">Dashboard</Link>
            </Button>
          </div>
        </Card>
      </motion.div>
    </main>
  );
};

export default NotFound;
