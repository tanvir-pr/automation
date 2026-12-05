import { Pressable, ScrollView, Text, View } from "react-native";
import { BD_DIVISIONS, districtsFor, upazilasFor } from "./bdLocations";
import { useTheme } from "./theme";
import { Field } from "./ui";

export type BdAddressValue = {
  division: string;
  district: string;
  upazila: string;
  union_name?: string;
  address: string;
};

function PickRow({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const { colors: c } = useTheme();
  if (!options.length && disabled) return null;
  return (
    <View style={{ marginBottom: 10, opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: "700", marginBottom: 6 }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: 6, paddingRight: 8 }}>
          {options.map((opt) => {
            const active = value === opt;
            return (
              <Pressable
                key={opt}
                disabled={disabled}
                onPress={() => onChange(opt)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: active ? c.chipOn : c.panelSolid,
                  borderWidth: 1,
                  borderColor: active ? c.accent : c.border,
                }}
              >
                <Text style={{ color: active ? c.chipOnText : c.ink, fontWeight: "600", fontSize: 12 }}>
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

export function BdAddressFields({
  value,
  onChange,
  bn = true,
  showUnion = true,
}: {
  value: BdAddressValue;
  onChange: (next: BdAddressValue) => void;
  bn?: boolean;
  showUnion?: boolean;
}) {
  const districts = value.division ? districtsFor(value.division).map((d) => d.name) : [];
  const upazilas =
    value.division && value.district ? upazilasFor(value.division, value.district) : [];

  function set(partial: Partial<BdAddressValue>) {
    onChange({ ...value, ...partial });
  }

  return (
    <View>
      <PickRow
        label={bn ? "বিভাগ" : "Division"}
        options={BD_DIVISIONS.map((d) => d.name)}
        value={value.division}
        onChange={(division) => set({ division, district: "", upazila: "" })}
      />
      <PickRow
        label={bn ? "জেলা" : "District"}
        options={districts}
        value={value.district}
        disabled={!value.division}
        onChange={(district) => set({ district, upazila: "" })}
      />
      <PickRow
        label={bn ? "উপজেলা" : "Upazila"}
        options={upazilas}
        value={value.upazila}
        disabled={!value.district}
        onChange={(upazila) => set({ upazila })}
      />
      {showUnion ? (
        <Field
          placeholder={bn ? "ইউনিয়ন / ওয়ার্ড (ঐচ্ছিক)" : "Union / ward (optional)"}
          value={value.union_name || ""}
          onChangeText={(union_name) => set({ union_name })}
        />
      ) : null}
      <Field
        placeholder={bn ? "বিস্তারিত ঠিকানা / রোড" : "Street / details"}
        value={value.address}
        onChangeText={(address) => set({ address })}
      />
    </View>
  );
}
