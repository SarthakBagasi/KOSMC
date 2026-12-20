"use client";

import { uploadHooks } from "@upstash/blob/react";
import type { UploadsHandler } from "./uploads";

export const { useUpload } = uploadHooks<UploadsHandler>({
  endpoint: "/api/uploads",
});
