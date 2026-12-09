"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Info, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  getDepartmentLabel,
  getProfilePictureUrl,
  getUserDisplayName,
  type CurrentUser,
} from "@/types/auth";

const lockedMessage = "This information is managed by your administrator.";

type EditableProfile = {
  first_name: string;
  last_name: string;
  middle_name: string;
  phone_number: string;
  address: string;
  sex: string;
  date_of_birth: string;
  nationality: string;
};

function initials(user: CurrentUser) {
  return (
    `${user.first_name[0] ?? ""}${user.last_name[0] ?? ""}`.toUpperCase() ||
    "US"
  );
}

function LockedField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-sm font-medium">
        <span>{label}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={`${label}: ${lockedMessage}`}
              className="text-muted-foreground"
            >
              <Info className="size-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{lockedMessage}</TooltipContent>
        </Tooltip>
      </div>
      <Input value={value || "Not provided"} disabled aria-disabled="true" />
    </div>
  );
}

function CropDialog({
  file,
  onSave,
  onOpenChange,
}: {
  file: File;
  onSave: (file: File) => Promise<boolean>;
  onOpenChange: (open: boolean) => void;
}) {
  const source = useMemo(() => URL.createObjectURL(file), [file]);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [viewportSize, setViewportSize] = useState(320);
  const [saving, setSaving] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const revokeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (revokeTimerRef.current !== null) {
      window.clearTimeout(revokeTimerRef.current);
      revokeTimerRef.current = null;
    }
    return () => {
      revokeTimerRef.current = window.setTimeout(() => {
        URL.revokeObjectURL(source);
        revokeTimerRef.current = null;
      }, 0);
    };
  }, [source]);

  useEffect(() => {
    if (!viewportRef.current) return;
    const observer = new ResizeObserver(([entry]) => {
      setViewportSize(entry.contentRect.width);
    });
    observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, []);

  const aspect = imageSize.width / imageSize.height;
  const imageWidth = imageSize.width
    ? (aspect >= 1 ? aspect * 100 : 100) * zoom
    : 100;
  const imageHeight = imageSize.height
    ? (aspect >= 1 ? 100 : (1 / aspect) * 100) * zoom
    : 100;

  function constrainOffset(next: { x: number; y: number }) {
    const renderedWidth = (imageWidth / 100) * viewportSize;
    const renderedHeight = (imageHeight / 100) * viewportSize;
    return {
      x: Math.max(
        -(renderedWidth - viewportSize) / 2,
        Math.min((renderedWidth - viewportSize) / 2, next.x),
      ),
      y: Math.max(
        -(renderedHeight - viewportSize) / 2,
        Math.min((renderedHeight - viewportSize) / 2, next.y),
      ),
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (saving) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setOffset(
      constrainOffset({
        x: drag.offsetX + event.clientX - drag.startX,
        y: drag.offsetY + event.clientY - drag.startY,
      }),
    );
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleZoomChange(value: number) {
    setZoom(value);
    setOffset(constrainOffset(offset));
  }

  async function saveCrop() {
    if (!imageRef.current || !imageSize.width || saving) return;
    setSaving(true);
    try {
      const scale = viewportSize / Math.min(imageSize.width, imageSize.height);
      const sourceSize = Math.min(imageSize.width, imageSize.height) / zoom;
      const centerX = imageSize.width / 2 - offset.x / (scale * zoom);
      const centerY = imageSize.height / 2 - offset.y / (scale * zoom);
      const sourceX = Math.max(
        0,
        Math.min(imageSize.width - sourceSize, centerX - sourceSize / 2),
      );
      const sourceY = Math.max(
        0,
        Math.min(imageSize.height - sourceSize, centerY - sourceSize / 2),
      );
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(
        imageRef.current,
        sourceX,
        sourceY,
        sourceSize,
        sourceSize,
        0,
        0,
        512,
        512,
      );
      const saved = await new Promise<boolean>((resolve, reject) => {
        canvas.toBlob(
          async (blob) => {
            if (!blob) {
              reject(new Error("The cropped image could not be prepared."));
              return;
            }
            try {
              resolve(
                await onSave(
                  new File([blob], "profile-picture.webp", {
                    type: "image/webp",
                  }),
                ),
              );
            } catch (error) {
              reject(error);
            }
          },
          "image/webp",
          0.86,
        );
      });
      if (saved) onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The cropped image could not be prepared.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Adjust profile picture</DialogTitle>
          <DialogDescription>
            Drag the image to position it inside the fixed square crop.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_8rem] md:items-start">
          <div
            ref={viewportRef}
            className="relative mx-auto aspect-square w-full max-w-80 cursor-grab touch-none overflow-hidden rounded-lg border-2 border-white/90 bg-slate-950 shadow-inner active:cursor-grabbing"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {source ? (
              <img
                ref={imageRef}
                src={source}
                alt="Profile picture crop"
                draggable={false}
                onLoad={(event) =>
                  setImageSize({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  })
                }
                className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
                style={{
                  width: `${imageWidth}%`,
                  height: `${imageHeight}%`,
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                }}
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 rounded-md border-2 border-white/90" />
          </div>
          <div className="space-y-3 text-center">
            <p className="text-sm font-medium">Preview</p>
            <div className="relative mx-auto size-24 overflow-hidden rounded-full border-4 border-primary/20 bg-muted">
              {source ? (
                <img
                  src={source}
                  alt="Cropped profile picture preview"
                  draggable={false}
                  className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
                  style={{
                    width: `${imageWidth}%`,
                    height: `${imageHeight}%`,
                    transform: `translate(calc(-50% + ${(offset.x / viewportSize) * 96}px), calc(-50% + ${(offset.y / viewportSize) * 96}px))`,
                  }}
                />
              ) : null}
            </div>
          </div>
        </div>
        <label
          className="space-y-2 text-sm font-medium"
          htmlFor="profile-picture-zoom"
        >
          Zoom
          <input
            id="profile-picture-zoom"
            type="range"
            min="1"
            max="3"
            step="0.1"
            value={zoom}
            onChange={(event) => handleZoomChange(Number(event.target.value))}
            disabled={saving}
            className="w-full"
          />
        </label>
        <DialogFooter className="sticky bottom-0 z-10 -mx-6 -mb-6 border-t bg-blue-200 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void saveCrop()}
            disabled={saving || !imageSize.width}
          >
            {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            {saving ? "Saving picture..." : "Save picture"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ProfilePageClient({
  initialUser,
}: {
  initialUser: CurrentUser;
}) {
  const [user, setUser] = useState(initialUser);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pictureSaving, setPictureSaving] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const profile = user.profile;
  const [form, setForm] = useState<EditableProfile>({
    first_name: user.first_name,
    last_name: user.last_name,
    middle_name: profile?.middle_name ?? "",
    phone_number: profile?.phone_number ?? "",
    address: profile?.address ?? "",
    sex: profile?.sex ?? "",
    date_of_birth: profile?.date_of_birth ?? "",
    nationality: profile?.nationality ?? "",
  });
  const pictureUrl = getProfilePictureUrl(user);

  function setField(name: keyof EditableProfile, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/account/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as CurrentUser & { detail?: string };
      if (!response.ok)
        throw new Error(data.detail ?? "Profile could not be updated.");
      setUser(data);
      setEditing(false);
      toast.success("Profile updated.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Profile could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function uploadPicture(file: File): Promise<boolean> {
    setPictureSaving(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const response = await fetch("/api/account/profile-picture", {
        method: "POST",
        body: data,
      });
      const result = (await response.json()) as CurrentUser & {
        detail?: string;
      };
      if (!response.ok)
        throw new Error(result.detail ?? "Profile picture could not be saved.");
      setUser(result);
      setSelectedFile(null);
      toast.success("Profile picture updated.");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Profile picture could not be saved.",
      );
      return false;
    } finally {
      setPictureSaving(false);
    }
  }

  async function removePicture() {
    setPictureSaving(true);
    try {
      const response = await fetch("/api/account/profile-picture", {
        method: "DELETE",
      });
      const result = (await response.json()) as CurrentUser & {
        detail?: string;
      };
      if (!response.ok)
        throw new Error(
          result.detail ?? "Profile picture could not be removed.",
        );
      setUser(result);
      toast.success("Profile picture removed.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Profile picture could not be removed.",
      );
    } finally {
      setPictureSaving(false);
    }
  }

  const roles = user.roles
    .map((role) => (typeof role === "object" ? role.name : String(role)))
    .join(", ");
  const manager = profile?.reports_to
    ? `${profile.reports_to.user.first_name} ${profile.reports_to.user.last_name}`
    : "";

  return (
    <TooltipProvider>
      <main className="space-y-6 p-4 sm:p-6 lg:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-primary">Account</p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              My profile
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Review your staff information and update the personal details you
              control.
            </p>
          </div>
          <Button
            type="button"
            variant={editing ? "outline" : "default"}
            onClick={() => setEditing((value) => !value)}
          >
            <Pencil className="mr-2 size-4" />
            {editing ? "Cancel editing" : "Edit profile"}
          </Button>
        </header>

        <section className="rounded-xl border bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative">
              <Avatar className="size-24 border-4 border-primary/10">
                <AvatarImage
                  src={pictureUrl ?? undefined}
                  alt={`${getUserDisplayName(user)} profile`}
                />
                <AvatarFallback className="bg-[#0B4F8A] text-xl font-semibold text-white">
                  {initials(user)}
                </AvatarFallback>
              </Avatar>
              <Button
                type="button"
                size="icon"
                className="absolute -bottom-1 -right-1 size-8 rounded-full"
                onClick={() => fileInput.current?.click()}
                disabled={pictureSaving}
                aria-label="Change profile picture"
              >
                <Camera className="size-4" />
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] ?? null)
                }
              />
            </div>
            <div>
              <h2 className="text-xl font-semibold">
                {getUserDisplayName(user)}
              </h2>
              <p className="text-sm text-muted-foreground">
                {profile?.job_title || "Staff"} · {getDepartmentLabel(profile)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{user.email}</p>
            </div>
            {pictureUrl ? (
              <Button
                type="button"
                variant="outline"
                className="sm:ml-auto"
                onClick={() => void removePicture()}
                disabled={pictureSaving}
              >
                <Trash2 className="mr-2 size-4" />
                Remove picture
              </Button>
            ) : null}
          </div>
          {selectedFile ? (
            <CropDialog
              file={selectedFile}
              onSave={uploadPicture}
              onOpenChange={(open) => {
                if (!open) setSelectedFile(null);
              }}
            />
          ) : null}
        </section>

        <form onSubmit={saveProfile} className="space-y-6">
          <section className="rounded-xl border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Personal information</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {(
                [
                  ["first_name", "First name"],
                  ["last_name", "Last name"],
                  ["middle_name", "Middle name"],
                  ["phone_number", "Phone number"],
                  ["date_of_birth", "Date of birth"],
                  ["nationality", "Nationality"],
                ] as const
              ).map(([name, label]) => (
                <label key={name} className="space-y-2 text-sm font-medium">
                  {label}
                  <Input
                    type={name === "date_of_birth" ? "date" : "text"}
                    value={form[name]}
                    disabled={!editing || saving}
                    onChange={(event) => setField(name, event.target.value)}
                  />
                </label>
              ))}
              <label className="space-y-2 text-sm font-medium">
                Sex
                <select
                  className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={form.sex}
                  disabled={!editing || saving}
                  onChange={(event) => setField("sex", event.target.value)}
                >
                  <option value="">Not specified</option>
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                </select>
              </label>
              <label className="space-y-2 text-sm font-medium md:col-span-2">
                Address
                <Textarea
                  value={form.address}
                  disabled={!editing || saving}
                  onChange={(event) => setField("address", event.target.value)}
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Employment information</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <LockedField
                label="Employee ID"
                value={profile?.employee_id ?? ""}
              />
              <LockedField label="Job title" value={profile?.job_title ?? ""} />
              <LockedField
                label="Employment type"
                value={profile?.employment_type ?? ""}
              />
              <LockedField
                label="Department"
                value={getDepartmentLabel(profile)}
              />
              <LockedField label="Reporting manager" value={manager} />
              <LockedField
                label="Start date"
                value={profile?.start_date ?? ""}
              />
            </div>
          </section>

          <section className="rounded-xl border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Access and account</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <LockedField label="Username" value={user.username} />
              <LockedField label="Work email" value={user.email} />
              <LockedField label="Roles" value={roles} />
              <LockedField
                label="Account status"
                value={user.is_active ? "Active" : "Inactive"}
              />
            </div>
          </section>

          {editing ? (
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Save changes
              </Button>
            </div>
          ) : null}
        </form>
      </main>
    </TooltipProvider>
  );
}
