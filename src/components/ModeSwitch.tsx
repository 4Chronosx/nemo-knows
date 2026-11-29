import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { SCAN_MODES, type ScanMode } from '@/domain/scan-mode';
import { colors } from '@/theme/colors';

const OPTIONS: Record<ScanMode, { label: string; hint: string }> = {
  barcode: { label: 'Barcode', hint: 'Scan the product barcode' },
  photo: { label: 'Photo', hint: 'Take a photo of the ingredient list' },
  type: { label: 'Type', hint: 'Type or paste the ingredients' },
};

function ModeIcon({ mode, color }: { mode: ScanMode; color: string }) {
  return (
    <Svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round">
      {mode === 'barcode' && <Path d="M4 6v12M7.5 6v12M11 6v12M15 6v12M18 6v12M21 6v12" />}
      {mode === 'photo' && (
        <>
          <Path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
          <Circle cx={12} cy={13} r={3.5} />
        </>
      )}
      {mode === 'type' && <Path d="M5 6h14M12 6v13M9 19h6" />}
    </Svg>
  );
}

/**
 * The three ways to scan, always visible. One is selected at a time, and picking another
 * swaps the panel below it without leaving the screen.
 */
export function ModeSwitch({
  mode,
  onChange,
  disabled = false,
}: {
  mode: ScanMode;
  onChange: (mode: ScanMode) => void;
  /** Locks the choice, e.g. while a photo is being read. */
  disabled?: boolean;
}) {
  return (
    <View accessibilityRole="tablist" style={s.row}>
      {SCAN_MODES.map((option) => {
        const selected = option === mode;
        const { label, hint } = OPTIONS[option];
        return (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityLabel={`${label}. ${hint}`}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option)}
            style={({ pressed }) => [
              s.segment,
              selected && s.selected,
              pressed && !selected && s.pressed,
              disabled && !selected && s.disabled,
            ]}>
            <ModeIcon mode={option} color={selected ? '#FFFFFF' : colors.ink} />
            <Text style={[s.label, selected && s.selectedLabel]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 6,
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 2,
    borderRadius: 16,
  },
  selected: { backgroundColor: colors.sea, borderColor: colors.sea },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
  label: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  selectedLabel: { color: '#FFFFFF', fontWeight: '800' },
});
