import type { Metadata } from "next";
import CatTug from "@/components/cat-tug/CatTug";

export default function CatTugPage() {
  return (
    <main className="min-h-screen py-4 sm:py-6">
      <CatTug />
    </main>
  );
}
