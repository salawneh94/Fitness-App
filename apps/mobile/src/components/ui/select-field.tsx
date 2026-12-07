import { Picker } from '@react-native-picker/picker';
import { Platform, View } from 'react-native';
import { colors } from '@fittrack/shared';

export default function SelectField<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <View className="rounded-xl border overflow-hidden" style={{ backgroundColor: colors.chartSurface, borderColor: colors.gridline }}>
      <Picker
        selectedValue={value}
        onValueChange={(v) => onChange(v as T)}
        // On the web the picker is a plain <select>, which keeps the browser's white background
        // unless told otherwise — and the light text meant for the dark theme vanished on it.
        style={
          Platform.OS === 'web'
            ? { color: colors.textPrimary, backgroundColor: colors.chartSurface, borderWidth: 0, height: 48, paddingHorizontal: 12, fontSize: 16 }
            : { color: colors.textPrimary }
        }
        dropdownIconColor={colors.textMuted}
      >
        {options.map((o) => (
          // The web's open list is drawn by the browser on a light surface: leave its text dark there.
          <Picker.Item key={o.value} label={o.label} value={o.value} color={Platform.OS === 'web' ? undefined : colors.textPrimary} />
        ))}
      </Picker>
    </View>
  );
}
