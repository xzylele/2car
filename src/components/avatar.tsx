import Image from "next/image";
import { carImageUrl } from "@/lib/supabase/env";

// Profile picture, or the first letter of the name on an orange circle.
export function Avatar({
  path,
  name,
  size,
  className = "",
}: {
  path?: string | null;
  name?: string | null;
  size: number;
  className?: string;
}) {
  const initial = (name ?? "").trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ac font-display font-bold text-on ${className}`}
    >
      {path ? (
        <Image src={carImageUrl(path)} alt="" fill sizes={`${size * 2}px`} className="object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}
