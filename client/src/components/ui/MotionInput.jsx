/**
 * InterviewAI - MotionInput.
 *
 * Simple entrance reveal for an input field. Focus/error styling stays in
 * CSS (existing Input component). Respects reduced motion.
 */
import { forwardRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Input from "./Input.jsx";

export const MotionInput = forwardRef(({ className, ...props }, ref) => {
  const rm = useReducedMotion();

  return (
    <motion.div
      as="div"
      className={`relative block w-full ${className ?? ""}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={rm ? { duration: 0.01 } : { duration: 0.3 }}
    >
      <Input ref={ref} {...props} />
    </motion.div>
  );
});

MotionInput.displayName = "MotionInput";

export { MotionInput };
export default MotionInput;
