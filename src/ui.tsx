// Ortak arayüz parçaları. Renk ve ölçüler temadan gelir.

import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Keyboard,
  KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tx, useTheme } from './theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, color, size }: { name: IconName; color?: string; size?: number }) {
  const t = useTheme();
  return <Ionicons name={name} size={size ?? t.size.icon} color={color ?? t.c.muted} />;
}

export function IconButton({
  name, label, onPress, color, disabled,
}: { name: IconName; label: string; onPress: () => void; color?: string; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={t.space[1]}
      style={({ pressed }) => ({
        width: t.size.touch, height: t.size.touch,
        alignItems: 'center', justifyContent: 'center',
        borderRadius: t.radius.pill,
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name={name} color={color} />
    </Pressable>
  );
}

/** Ekran çerçevesi: güvenli alan + zemin. */
export function Screen({ children, bottomInset = true }: { children: React.ReactNode; bottomInset?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1, backgroundColor: t.c.bg,
        paddingTop: insets.top, paddingBottom: bottomInset ? insets.bottom : 0,
        paddingLeft: insets.left, paddingRight: insets.right,
      }}
    >
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}

export function TopBar({
  title, onBack, right, left,
}: { title?: string; onBack?: () => void; right?: React.ReactNode; left?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        height: t.size.bar, flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: t.space[1],
      }}
    >
      {onBack ? <IconButton name="chevron-back" label="Geri" onPress={onBack} color={t.c.text} /> : null}
      {left}
      {title ? (
        <Text
          numberOfLines={1}
          accessibilityRole="header"
          style={[tx(t, 'lg'), { flex: 1, marginLeft: onBack ? 0 : t.space[3] }]}
        >
          {title}
        </Text>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {right}
    </View>
  );
}

export function Button({
  label, onPress, variant = 'primary', icon, disabled, style,
}: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger';
  icon?: IconName; disabled?: boolean; style?: ViewStyle;
}) {
  const t = useTheme();
  const bg = variant === 'primary' ? t.c.accent : variant === 'danger' ? t.c.danger : t.c.surface;
  const fg = variant === 'secondary' ? t.c.text : variant === 'danger' ? t.c.bg : t.c.onAccent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        {
          minHeight: t.size.touch, paddingHorizontal: t.space[4], borderRadius: t.radius.md,
          backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
          gap: t.space[2], opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
          borderWidth: variant === 'secondary' ? StyleSheet.hairlineWidth : 0,
          borderColor: t.c.border,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} color={fg} size={18} /> : null}
      <Text style={[tx(t, 'base', fg), { fontWeight: '600' }]}>{label}</Text>
    </Pressable>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.c.border }} />;
}

export function SectionTitle({ children }: { children: string }) {
  const t = useTheme();
  return (
    <Text
      style={[
        tx(t, 'xs', t.c.muted),
        {
          textTransform: 'uppercase', letterSpacing: 0.8,
          paddingHorizontal: t.space[4], paddingTop: t.space[5], paddingBottom: t.space[2],
        },
      ]}
    >
      {children}
    </Text>
  );
}

export function SettingRow({
  icon, label, value, onPress, toggle, onToggle, danger, hint,
}: {
  icon?: IconName; label: string; value?: string; onPress?: () => void;
  toggle?: boolean; onToggle?: (v: boolean) => void; danger?: boolean; hint?: string;
}) {
  const t = useTheme();
  const isSwitch = toggle !== undefined;
  const color = danger ? t.c.danger : t.c.text;
  return (
    <Pressable
      onPress={isSwitch ? () => onToggle?.(!toggle) : onPress}
      disabled={!isSwitch && !onPress}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityState={isSwitch ? { checked: toggle } : undefined}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => ({
        minHeight: t.size.bar, flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: t.space[4], gap: t.space[3],
        backgroundColor: pressed ? t.c.surface : 'transparent',
      })}
    >
      {icon ? <Icon name={icon} color={danger ? t.c.danger : t.c.muted} /> : null}
      <View style={{ flex: 1, paddingVertical: t.space[2] }}>
        <Text style={tx(t, 'base', color)}>{label}</Text>
        {hint ? <Text style={tx(t, 'sm', t.c.muted)}>{hint}</Text> : null}
      </View>
      {value ? <Text style={tx(t, 'sm', t.c.muted)}>{value}</Text> : null}
      {isSwitch ? (
        <Switch
          value={toggle}
          onValueChange={onToggle}
          trackColor={{ true: t.c.accent, false: t.c.border }}
          thumbColor={t.c.raised}
          accessibilityLabel={label}
        />
      ) : onPress && !danger ? (
        <Icon name="chevron-forward" size={18} />
      ) : null}
    </Pressable>
  );
}

/** Alttan açılan sayfa. */
export function Sheet({
  visible, onClose, title, children,
}: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [kb, setKb] = React.useState(0);
  React.useEffect(() => {
    if (!visible) { setKb(0); return; }
    const sh = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const hd = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { sh.remove(); hd.remove(); };
  }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          onPress={onClose}
          accessibilityLabel="Kapat"
          accessibilityRole="button"
          style={[StyleSheet.absoluteFill, { backgroundColor: t.c.overlay }]}
        />
        <View
          style={{
            backgroundColor: t.c.raised, borderTopLeftRadius: t.radius.lg,
            borderTopRightRadius: t.radius.lg, paddingBottom: kb ? t.space[2] : insets.bottom + t.space[2],
            marginBottom: kb, maxHeight: kb ? '60%' : '85%',
          }}
        >
          <View
            style={{
              alignSelf: 'center', width: t.space[6], height: t.space[1],
              borderRadius: t.radius.pill, backgroundColor: t.c.border, marginTop: t.space[2],
            }}
          />
          {title ? (
            <Text
              numberOfLines={2}
              style={[tx(t, 'lg'), { paddingHorizontal: t.space[4], paddingVertical: t.space[3] }]}
            >
              {title}
            </Text>
          ) : (
            <View style={{ height: t.space[2] }} />
          )}
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function OptionRow({
  label, selected, onPress, hint,
}: { label: string; selected: boolean; onPress: () => void; hint?: string }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => ({
        minHeight: t.size.bar, flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: t.space[4], backgroundColor: pressed ? t.c.surface : 'transparent',
      })}
    >
      <View style={{ flex: 1 }}>
        <Text style={tx(t, 'base')}>{label}</Text>
        {hint ? <Text style={tx(t, 'sm', t.c.muted)}>{hint}</Text> : null}
      </View>
      {selected ? <Icon name="checkmark" color={t.c.accent} /> : null}
    </Pressable>
  );
}

export function EmptyState({
  icon, text, action,
}: { icon: IconName; text: string; action?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: t.space[6], gap: t.space[3] }}>
      <Icon name={icon} size={t.space[7]} color={t.c.border} />
      <Text style={[tx(t, 'base', t.c.muted), { textAlign: 'center' }]}>{text}</Text>
      {action}
    </View>
  );
}

export function Checkbox({
  checked, onPress, label,
}: { checked: boolean; onPress: () => void; label: string }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      hitSlop={t.space[2]}
      style={{ width: t.size.row, height: t.size.row, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon
        name={checked ? 'checkmark-circle' : 'ellipse-outline'}
        color={checked ? t.c.success : t.c.borderInput}
      />
    </Pressable>
  );
}
