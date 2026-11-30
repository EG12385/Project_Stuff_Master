import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import {
  getResources,
  createResource,
  getResourceFile,
  deleteResource,
} from "../controllers/resource.js";

const router = express.Router();

const resourceBody = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  type: z.enum(["Document", "Image", "Video", "Link", "Other"]).optional(),
  url: z.string().optional(),
  // Uploaded-file payload (device upload), stored as base64.
  fileName: z.string().optional(),
  fileType: z.string().optional(),
  fileSize: z.number().optional(),
  fileData: z.string().optional(),
});

// More specific route first: fetch one uploaded file's bytes.
router.get(
  "/:resourceId/file",
  authMiddleware,
  validateRequest({ params: z.object({ resourceId: z.string() }) }),
  getResourceFile
);

router.get(
  "/:projectId",
  authMiddleware,
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  getResources
);

router.post(
  "/:projectId",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: resourceBody,
  }),
  createResource
);

router.delete(
  "/:resourceId",
  authMiddleware,
  validateRequest({ params: z.object({ resourceId: z.string() }) }),
  deleteResource
);

export default router;
