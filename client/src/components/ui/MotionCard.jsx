/**
 * InterviewAI - MotionCard.
 *
 * Card with a subtle hover lift (transform only). Hover lift is disabled
 * under reduced motion or on touch devices. Wraps the existing Card look.
 */
import { forwardRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Card from "./Card.jsx";

export const MotionCard = forwardRef(
  ({ hover = true, className, children, ...props }, ref) => {
    const rm = useReducedMotion();

    return (
      <motion.div
        ref={ref}
        as="div"
        whileHover={rm || !hover ? {} : { y: -4 }}
        whileTap={rm || !hover ? {} : { scale: 0.98 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        initial={false}
        className={className ?? ""}
        {...props}
      >
        <Card hover={false}>{children}</Card>
      </motion.div>
    );
  }
);

MotionCard.displayName = "MotionCard";

export { MotionCard };
export default MotionCard;
