"use client";

import { Suspense } from "react";
import { WriteForm } from "./WriteForm";

export default function WritePage() {
  return (
    <Suspense fallback={<WritePageLoading />}>
      <WriteForm />
    </Suspense>
  );
}

function WritePageLoading() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <p className="text-gray-500">로딩 중...</p>
    </div>
  );
}
