"use client";

import { BD_DIVISIONS, districtsFor, upazilasFor } from "@/lib/bdLocations";

export type BdAddressValue = {
  division: string;
  district: string;
  upazila: string;
  union_name?: string;
  address: string;
};

export function BdAddressFields({
  value,
  onChange,
  bn = true,
  showUnion = true,
  compact = false,
}: {
  value: BdAddressValue;
  onChange: (next: BdAddressValue) => void;
  bn?: boolean;
  showUnion?: boolean;
  compact?: boolean;
}) {
  const districts = value.division ? districtsFor(value.division) : [];
  const upazilas =
    value.division && value.district ? upazilasFor(value.division, value.district) : [];

  function set(partial: Partial<BdAddressValue>) {
    onChange({ ...value, ...partial });
  }

  const grid = compact ? "grid gap-2 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-2";

  return (
    <div className={grid}>
      <label className="field-label text-sm">
        {bn ? "বিভাগ" : "Division"}
        <select
          className="field mt-1"
          value={value.division}
          onChange={(e) =>
            set({ division: e.target.value, district: "", upazila: "" })
          }
        >
          <option value="">{bn ? "নির্বাচন করুন…" : "Select…"}</option>
          {BD_DIVISIONS.map((d) => (
            <option key={d.name} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field-label text-sm">
        {bn ? "জেলা" : "District"}
        <select
          className="field mt-1"
          value={value.district}
          disabled={!value.division}
          onChange={(e) => set({ district: e.target.value, upazila: "" })}
        >
          <option value="">{bn ? "নির্বাচন করুন…" : "Select…"}</option>
          {districts.map((d) => (
            <option key={d.name} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field-label text-sm">
        {bn ? "উপজেলা" : "Upazila"}
        <select
          className="field mt-1"
          value={value.upazila}
          disabled={!value.district}
          onChange={(e) => set({ upazila: e.target.value })}
        >
          <option value="">{bn ? "নির্বাচন করুন…" : "Select…"}</option>
          {upazilas.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </label>

      {showUnion ? (
        <label className="field-label text-sm">
          {bn ? "ইউনিয়ন / ওয়ার্ড" : "Union / ward"}
          <input
            className="field mt-1"
            value={value.union_name || ""}
            onChange={(e) => set({ union_name: e.target.value })}
            placeholder={bn ? "ঐচ্ছিক" : "Optional"}
          />
        </label>
      ) : null}

      <label className={`field-label text-sm ${showUnion ? "sm:col-span-2" : "sm:col-span-2"}`}>
        {bn ? "বিস্তারিত ঠিকানা" : "Street / details"}
        <textarea
          className="field mt-1 min-h-[4rem] resize-y"
          value={value.address}
          onChange={(e) => set({ address: e.target.value })}
          placeholder={
            bn
              ? "বাড়ি/রোড, মার্কেট, ল্যান্ডমার্ক…"
              : "House/road, market, landmark…"
          }
        />
      </label>
    </div>
  );
}
