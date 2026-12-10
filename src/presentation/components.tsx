import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { type ReactNode } from 'react';
import { type Paper } from '../domain/papers';
import { useAppearance, useArchive } from './runtime';

export function Button({ children, onPress, active, disabled, testID }: {
  children: string; onPress: () => void; active?: boolean; disabled?: boolean; testID?: string;
}) {
  const { colors } = useAppearance();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected: active }}
    testID={testID} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, { borderColor: active ? colors.accent : colors.line,
      backgroundColor: active ? colors.accent : colors.card, opacity: disabled ? .48 : pressed ? .7 : 1 }]}>
    <Text style={[styles.action, { color: active ? colors.onAccent : colors.ink }]}>{children}</Text>
  </Pressable>;
}

export function Heading({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useAppearance();
  return <View style={style}><Text accessibilityRole="header" style={[styles.heading, { color: colors.ink }]}>
    {children}
  </Text></View>;
}

export function PaperCard({ paper, open }: { paper: Paper; open: (id: string) => void }) {
  const { colors, language, l } = useAppearance();
  const saved = useArchive((state) => state.saved.some((entry) => entry.id === paper.id));
  const toggle = useArchive((state) => state.toggleSaved);
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}>
    <Pressable accessibilityRole="button" onPress={() => open(paper.id)} testID={'paper-' + paper.id}
      style={({ pressed }) => [{ opacity: pressed ? .65 : 1 }, styles.cardBody]}>
      <Text style={[styles.meta, { color: colors.accent }]}>{l[paper.topic]} · {paper.year}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{paper.title[language]}</Text>
      <Text style={[styles.byline, { color: colors.muted }]}>{paper.authors}</Text>
      <Text numberOfLines={2} style={[styles.abstract, { color: colors.muted }]}>{paper.summary[language]}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={saved ? l.remove : l.add}
      accessibilityState={{ selected: saved }} testID={'save-' + paper.id} onPress={() => toggle(paper)}
      style={[styles.bookmark, { backgroundColor: colors.soft }]}>
      <Text style={{ fontSize: 21, color: colors.accent }}>{saved ? '✓' : '+'}</Text>
    </Pressable>
  </View>;
}

export const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 780, alignSelf: 'center', paddingHorizontal: 19, paddingTop: 15, paddingBottom: 30 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { borderWidth: 1, minHeight: 45, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 13, paddingVertical: 8 },
  action: { fontSize: 14, fontWeight: '700' },
  heading: { fontFamily: 'serif', fontSize: 37, fontWeight: '700', lineHeight: 45 },
  section: { fontSize: 17, fontWeight: '700', marginTop: 20, marginBottom: 9 },
  body: { fontSize: 15, lineHeight: 23 },
  notice: { padding: 13, borderRadius: 12, marginVertical: 8 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, fontSize: 15, paddingVertical: 10 },
  card: { borderWidth: 1, borderRadius: 15, flexDirection: 'row', marginBottom: 9, padding: 14, gap: 8, alignItems: 'flex-start' },
  cardBody: { flex: 1 },
  meta: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 20, fontFamily: 'serif', fontWeight: '700', marginTop: 5 },
  byline: { fontSize: 13, marginTop: 5 },
  abstract: { fontSize: 14, lineHeight: 20, marginTop: 7 },
  bookmark: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
