import { Router } from "express";
import protect from "../middleware/authMiddleware.js";
import { getMyGamification } from "../controllers/gamificationController.js";

const router = Router();

router.use(protect);

router.get("/me", getMyGamification);

export default router;
