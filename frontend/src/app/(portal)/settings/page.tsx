"use client";

import { FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fileToLogoDataUrl } from "@/lib/image";
import type {
  BillingOverview,
  BusinessType,
  BusinessTypeChangeRequest,
  ShopFeatures,
  User,
} from "@/lib/types";
import { BUSINESS_TYPE_LIST, getShopProfile } from "@/lib/shopProfiles";
import { Alert, PageHeader } from "@/components/ui";
import Link from "next/link";

const FEATURE_LABELS: { key: keyof ShopFeatures; label: string }[] = [
  { key: "pos", label: "POS / sales" },
  { key: "ai_chat", label: "AI chat" },
  { key: "rag", label: "RAG knowledge" },
  { key: "sms", label: "SMS" },
  { key: "mobile", label: "Mobile API" },
  { key: "storefront", label: "Storefront" },
];

export default function SettingsPage() {
  const { user, refresh } = useAuth();
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [error, setError] = useState("");
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"staff" | "manager">("staff");
  const [inviteLink, setInviteLink] = useState("");
  const [typeBusy, setTypeBusy] = useState(false);
  const [typeMsg, setTypeMsg] = useState("");
  const [requestedType, setRequestedType] = useState<BusinessType | "">("");
  const [typeReason, setTypeReason] = useState("");
  const [typeRequests, setTypeRequests] = useState<BusinessTypeChangeRequest[]>([]);
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [staff, setStaff] = useState<User[]>([]);
  const profile = getShopProfile(user?.shop?.business_type);

  const canInvite = user?.role === "admin" || user?.role === "manager";
  const pendingTypeRequest = typeRequests.find((r) => r.status === "pending");

  useEffect(() => {
    void api
      .billingOverview()
      .then(setOverview)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Failed to load"));
  }, []);

  useEffect(() => {
    if (!canInvite) return;
    void api
      .myBusinessTypeChangeRequests()
      .then(setTypeRequests)
      .catch(() => setTypeRequests([]));
    void api
      .shopStaff()
      .then(setStaff)
      .catch(() => setStaff([]));
  }, [canInvite]);

  useEffect(() => {
    setShopName(user?.shop?.name || "");
    setShopPhone(user?.shop?.phone || "");
    setShopAddress(user?.shop?.address || "");
  }, [user?.shop?.name, user?.shop?.phone, user?.shop?.address]);

  async function onInvite(e: FormEvent) {
    e.preventDefault();
    if (!canInvite) return;
    setInviteBusy(true);
    setInviteMsg("");
    setError("");
    setInviteLink("");
    try {
      const res = await api.inviteStaff({
        name: inviteName.trim() || undefined,
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      const path = res.invite_url_hint.startsWith("http")
        ? res.invite_url_hint
        : `${window.location.origin}${res.invite_url_hint.startsWith("/") ? "" : "/"}${res.invite_url_hint}`;
      setInviteLink(path);
      setInviteMsg(`Invited ${res.email} as ${res.role}. Share the link below.`);
      setInviteEmail("");
      setInviteName("");
      void api.shopStaff().then(setStaff).catch(() => undefined);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invite failed");
    } finally {
      setInviteBusy(false);
    }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!canInvite) return;
    setProfileBusy(true);
    setProfileMsg("");
    setError("");
    try {
      await api.updateShopProfile({
        name: shopName.trim(),
        phone: shopPhone.trim(),
        address: shopAddress.trim(),
      });
      await refresh();
      setProfileMsg("Shop profile saved");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save profile");
    } finally {
      setProfileBusy(false);
    }
  }

  async function onLogo(file: File | null) {
    if (!file || !canInvite) return;
    setProfileBusy(true);
    setError("");
    try {
      const logo_url = await fileToLogoDataUrl(file);
      await api.updateShopProfile({ logo_url });
      await refresh();
      setProfileMsg("Logo updated — shows on receipt and sidebar");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Logo failed");
    } finally {
      setProfileBusy(false);
    }
  }

  async function clearLogo() {
    if (!canInvite) return;
    setProfileBusy(true);
    try {
      await api.updateShopProfile({ clear_logo: true });
      await refresh();
      setProfileMsg("Logo removed");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not clear logo");
    } finally {
      setProfileBusy(false);
    }
  }

  async function onApplyTypeChange(e: FormEvent) {
    e.preventDefault();
    if (!canInvite || !requestedType || requestedType === profile.id) return;
    setTypeBusy(true);
    setTypeMsg("");
    setError("");
    try {
      const row = await api.applyBusinessTypeChange(requestedType, typeReason.trim());
      setTypeRequests((prev) => [row, ...prev.filter((r) => r.id !== row.id)]);
      setTypeMsg(
        `Application submitted for ${getShopProfile(requestedType).en}. Platform admin will review.`,
      );
      setTypeReason("");
      setRequestedType("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit application");
    } finally {
      setTypeBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Shop profile, staff invites, access, and features." />
      {error ? <Alert>{error}</Alert> : null}
      {inviteMsg ? <Alert tone="ok">{inviteMsg}</Alert> : null}
      {typeMsg ? <Alert tone="ok">{typeMsg}</Alert> : null}
      {profileMsg ? <Alert tone="ok">{profileMsg}</Alert> : null}

      <section id="shop-brand" className="panel space-y-4 p-4 scroll-mt-20">
        <div>
          <h2 className="text-sm font-semibold">Shop brand & contact</h2>
          <p className="text-xs text-[var(--muted)]">
            Logo and address appear on thermal receipts and in the sidebar after login.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {user?.shop?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.shop.logo_url} alt="" className="shop-logo-preview" />
          ) : (
            <div className="shop-logo-placeholder">Logo</div>
          )}
          <div className="flex flex-wrap gap-2">
            <label className="btn btn-ghost btn-sm cursor-pointer">
              {profileBusy ? "Saving…" : "Upload logo"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={!canInvite || profileBusy}
                onChange={(e) => void onLogo(e.target.files?.[0] || null)}
              />
            </label>
            {user?.shop?.logo_url ? (
              <button type="button" className="btn btn-ghost btn-sm" disabled={profileBusy} onClick={() => void clearLogo()}>
                Remove
              </button>
            ) : null}
          </div>
        </div>
        <form onSubmit={(e) => void saveProfile(e)} className="grid gap-3 sm:grid-cols-2">
          <label className="field-label sm:col-span-2">
            Shop name
            <input className="field mt-1" value={shopName} onChange={(e) => setShopName(e.target.value)} required />
          </label>
          <label className="field-label">
            Phone
            <input className="field mt-1" value={shopPhone} onChange={(e) => setShopPhone(e.target.value)} />
          </label>
          <label className="field-label sm:col-span-2">
            Address
            <textarea
              className="field mt-1 min-h-[4rem] resize-y"
              value={shopAddress}
              onChange={(e) => setShopAddress(e.target.value)}
              placeholder="Shown on receipt"
            />
          </label>
          <div className="sm:col-span-2">
            <button className="btn btn-primary" type="submit" disabled={!canInvite || profileBusy}>
              {profileBusy ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">Shop category</h2>
        <p className="text-xs text-[var(--muted)]">
          Locked after signup. Only company platform admin can change it — submit an application
          below.
        </p>
        <p className="text-sm font-semibold" style={{ color: profile.accent }}>
          Current: {profile.en} · {profile.bn}
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {BUSINESS_TYPE_LIST.map((p) => (
            <div
              key={p.id}
              className="rounded-[14px] border px-3 py-2.5 text-left text-sm"
              style={{
                borderColor: p.id === profile.id ? p.accent : "var(--line)",
                background:
                  p.id === profile.id
                    ? `color-mix(in srgb, ${p.accent} 12%, transparent)`
                    : "transparent",
                opacity: p.id === profile.id ? 1 : 0.55,
              }}
            >
              <span className="font-semibold">{p.en}</span>
              <span className="mt-1 block text-xs text-[var(--muted)] line-clamp-2">{p.blurbEn}</span>
            </div>
          ))}
        </div>

        {canInvite ? (
          <form onSubmit={(e) => void onApplyTypeChange(e)} className="space-y-3 border-t border-[var(--border)] pt-3">
            <h3 className="text-sm font-medium">Apply to change category</h3>
            {pendingTypeRequest ? (
              <Alert tone="ok">
                Pending: {getShopProfile(pendingTypeRequest.requested_type).en} — waiting for
                platform admin review.
              </Alert>
            ) : (
              <>
                <label className="field-label text-sm">
                  Requested category
                  <select
                    className="field mt-1"
                    value={requestedType}
                    onChange={(e) => setRequestedType(e.target.value as BusinessType | "")}
                    required
                  >
                    <option value="">Select…</option>
                    {BUSINESS_TYPE_LIST.filter((p) => p.id !== profile.id).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.en} · {p.bn}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label text-sm">
                  Reason (min 10 characters)
                  <textarea
                    className="field mt-1 min-h-[4.5rem] resize-y"
                    value={typeReason}
                    onChange={(e) => setTypeReason(e.target.value)}
                    required
                    minLength={10}
                    placeholder="Why do you need a different shop category?"
                  />
                </label>
                <button className="btn btn-primary" type="submit" disabled={typeBusy || !requestedType}>
                  {typeBusy ? "Submitting…" : "Submit application"}
                </button>
              </>
            )}
            {typeRequests.length > 0 ? (
              <ul className="space-y-2 text-xs text-[var(--muted)]">
                {typeRequests.slice(0, 5).map((r) => (
                  <li key={r.id} className="border-t border-[var(--border)] pt-2">
                    {getShopProfile(r.current_type).en} → {getShopProfile(r.requested_type).en} ·{" "}
                    <span className="capitalize">{r.status}</span>
                    {r.admin_note ? ` · ${r.admin_note}` : ""}
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
        ) : null}
      </section>

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">Signed-in user</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[var(--muted)]">Name</dt>
            <dd>{user?.name}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Email</dt>
            <dd>{user?.email}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Role</dt>
            <dd className="capitalize">{user?.role}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Shop ID</dt>
            <dd className="font-mono text-xs">{user?.shop_id || "—"}</dd>
          </div>
        </dl>
      </section>

      {canInvite ? (
        <section className="panel space-y-3 p-4">
          <h2 className="text-sm font-semibold">Team roster</h2>
          <p className="text-xs text-[var(--muted)]">Active staff and managers on this shop.</p>
          <ul className="space-y-2 text-sm">
            {staff.map((s) => (
              <li key={s.id} className="list-row border-b border-[var(--line)] py-2">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-[var(--muted)]">{s.email}</p>
                </div>
                <span className="badge badge-muted capitalize">{s.role}</span>
              </li>
            ))}
            {!staff.length ? (
              <li className="text-xs text-[var(--muted)]">No staff loaded yet — invite below.</li>
            ) : null}
          </ul>
        </section>
      ) : null}

      {canInvite ? (
        <section className="panel space-y-3 p-4">
          <h2 className="text-sm font-semibold">Invite staff</h2>
          <p className="text-xs text-[var(--muted)]">
            Send an invite with a role. They open the link, set a password, and join this shop.
          </p>
          <form onSubmit={onInvite} className="grid gap-3 sm:grid-cols-2">
            <label className="field-label text-sm">
              Name (optional)
              <input
                className="field mt-1"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Staff name"
              />
            </label>
            <label className="field-label text-sm">
              Email
              <input
                className="field mt-1"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="staff@example.com"
              />
            </label>
            <label className="field-label text-sm">
              Role
              <select
                className="field mt-1"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "staff" | "manager")}
              >
                <option value="staff">Staff (cashier / POS)</option>
                <option value="manager">Manager</option>
              </select>
            </label>
            <div className="flex items-end">
              <button className="btn btn-primary w-full" type="submit" disabled={inviteBusy}>
                {inviteBusy ? "Sending…" : "Send invite"}
              </button>
            </div>
          </form>
          {inviteLink ? (
            <div className="rounded border border-[var(--border)] bg-[var(--panel)] p-3 text-xs">
              <p className="mb-1 font-medium">Invite link</p>
              <a className="break-all underline" href={inviteLink}>
                {inviteLink}
              </a>
              <button
                type="button"
                className="btn btn-ghost btn-sm mt-2"
                onClick={() => void navigator.clipboard.writeText(inviteLink)}
              >
                Copy link
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">Shop & access</h2>
        {overview ? (
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[var(--muted)]">Name</dt>
              <dd>{overview.shop_name}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Status</dt>
              <dd>{overview.status}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Plan</dt>
              <dd>{overview.plan?.name || "—"}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Access active</dt>
              <dd>{overview.access_active === false ? "No (expired)" : "Yes"}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Access ends</dt>
              <dd>
                {overview.access_ends_at
                  ? new Date(overview.access_ends_at).toLocaleString()
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Days remaining</dt>
              <dd>
                {overview.days_remaining != null
                  ? overview.days_remaining
                  : overview.is_comped
                    ? "∞"
                    : "—"}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-[var(--muted)]">Loading…</p>
        )}
        <Link href="/billing" className="btn btn-ghost mt-2 inline-flex">
          Open billing
        </Link>
      </section>

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-semibold">Features</h2>
        <p className="text-xs text-[var(--muted)]">
          Configured by platform admin. “Active now” = access window open and feature enabled.
        </p>
        {overview?.features_effective ? (
          <ul className="space-y-2 text-sm">
            {FEATURE_LABELS.map(({ key, label }) => {
              const configured = overview.features?.[key];
              const effective = overview.features_effective?.[key];
              return (
                <li
                  key={key}
                  className="flex items-center justify-between border-t border-[var(--border)] pt-2"
                >
                  <span>{label}</span>
                  <span className="text-xs">
                    {configured ? "On" : "Off"} ·{" "}
                    <span className={effective ? "text-emerald-700" : "text-[var(--muted)]"}>
                      {effective ? "active now" : "inactive now"}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-[var(--muted)]">Loading…</p>
        )}
      </section>
    </div>
  );
}
