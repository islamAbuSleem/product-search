"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { Icon } from "@/components/ui/icon";

type ProductFollowProps = {
  productId: string;
};

export function ProductFollow({ productId }: ProductFollowProps) {
  const { isSignedIn } = useUser();
  const [followed, setFollowed] = useState(false);
  const [followPending, setFollowPending] = useState(false);
  const [followError, setFollowError] = useState<string | null>(null);

  async function handleFollow() {
    setFollowPending(true);
    setFollowError(null);
    setFollowed(true);
    try {
      const res = await fetch("/api/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (!res.ok) throw new Error("Follow failed");
    } catch {
      setFollowed(false);
      setFollowError("Could not follow this product. Try again.");
    } finally {
      setFollowPending(false);
    }
  }

  if (!isSignedIn) return null;

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleFollow}
        disabled={followed || followPending}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-label-md text-on-surface transition-colors hover:border-primary hover:text-primary disabled:cursor-default disabled:opacity-70"
      >
        <Icon name={followed ? "bookmark_added" : "bookmark_add"} size={16} />
        {followed ? "Following" : "Follow product"}
      </button>
      {followError ? (
        <p role="alert" className="text-label-sm text-error">
          {followError}
        </p>
      ) : null}
    </div>
  );
}
