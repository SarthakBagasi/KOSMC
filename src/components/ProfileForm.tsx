"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Lock } from "lucide-react";
import type { UserRole } from "@/types";

interface ProfileFormProps {
  initialProfile: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    bio: string;
    avatarUrl: string | null;
    createdAt: string;
  };
}

export function ProfileForm({ initialProfile }: ProfileFormProps) {
  const router = useRouter();
  const [savedName, setSavedName] = useState(initialProfile.fullName);
  const [savedBio, setSavedBio] = useState(initialProfile.bio);
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [bio, setBio] = useState(initialProfile.bio);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const isDirty = fullName.trim() !== savedName || bio.trim() !== savedBio;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});

    if (fullName.trim().length < 2) {
      setFieldErrors({ fullName: ["Full name must be at least 2 characters."] });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          bio: bio.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.fieldErrors) setFieldErrors(data.fieldErrors);
        toast.error(data?.error || "Could not update profile.");
        return;
      }
      setSavedName(data.user.fullName);
      setSavedBio(data.user.bio);
      setFullName(data.user.fullName);
      setBio(data.user.bio);
      toast.success("Profile updated.");
      router.refresh();
    } catch {
      toast.error("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-white">
          Profile & Bio
        </h2>
        <p className="text-xs text-slate-400">
          Updates appear on your public channel, comments, and video credits.
        </p>
      </div>

      {/* Display Name */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="profile-fullname"
            className="text-xs font-medium text-slate-300"
          >
            Display Name
          </label>
          <span className="text-[11px] tabular-nums text-slate-500">
            {fullName.length}/80
          </span>
        </div>
        <input
          id="profile-fullname"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          maxLength={80}
          placeholder="Your name"
          className="w-full rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-400/50"
        />
        {fieldErrors.fullName?.[0] && (
          <p className="text-xs text-red-400">{fieldErrors.fullName[0]}</p>
        )}
      </div>

      {/* Bio */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="profile-bio"
            className="text-xs font-medium text-slate-300"
          >
            Bio
          </label>
          <span className="text-[11px] tabular-nums text-slate-500">
            {bio.length}/500
          </span>
        </div>
        <textarea
          id="profile-bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={5}
          maxLength={500}
          placeholder="Share your filmmaking style, influences, or favorite genres..."
          className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-400/50"
        />
        {fieldErrors.bio?.[0] && (
          <p className="text-xs text-red-400">{fieldErrors.bio[0]}</p>
        )}
      </div>

      {/* Read-only Role */}
      <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Lock className="h-3.5 w-3.5 text-slate-500" />
          <span>Account role</span>
        </div>
        <span className="text-xs font-semibold capitalize text-slate-200">
          {initialProfile.role}
        </span>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2.5 pt-2">
        {isDirty && (
          <button
            type="button"
            onClick={() => {
              setFullName(savedName);
              setBio(savedBio);
              setFieldErrors({});
            }}
            className="rounded-full px-4 py-2 text-xs font-medium text-slate-400 transition-colors hover:text-white"
          >
            Reset
          </button>
        )}
        <button
          type="submit"
          disabled={saving || !isDirty}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#0B0D10] transition-all hover:scale-[1.02] hover:bg-blue-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save Changes
        </button>
      </div>
    </form>
  );
}
