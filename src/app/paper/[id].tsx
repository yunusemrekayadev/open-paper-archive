import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, Text, View } from 'react-native';
import { ArchiveError, doiUrl, type Issue, type Paper } from '../../domain/papers';
import { Button, Heading, styles } from '../../presentation/components';
import { useAppearance, useArchive } from '../../presentation/runtime';

export default function DetailScreen() {
  const { id } = useLocalSearchParams<{id: string}>();
  return <PaperDetails id={typeof id === 'string' ? id : ''} key={id} />;
}

function PaperDetails({ id }: { id: string }) {
  const { l, colors, language } = useAppearance();
  const detail = useArchive((state) => state.detail);
  const started = useArchive((state) => state.started);
  const toggle = useArchive((state) => state.toggleSaved);
  const saved = useArchive((state) => state.saved.some((item)=>item.id===id));
  const [paper, setPaper] = useState<Paper | null>(null);
  const [issue, setIssue] = useState<Issue | null>(null);
  useEffect(() => {
    if (!started) return;
    let active = true;
    void detail(id).then((value) => { if (active) setPaper(value); })
      .catch((error: unknown) => { if (active) setIssue(error instanceof ArchiveError ? error.issue : 'unavailable'); });
    return () => { active = false; };
  }, [id, detail, started]);
  return <ScrollView contentContainerStyle={styles.content}>
    {issue && <Text accessibilityRole="alert" style={[styles.notice,{color:colors.accent}]}>{l[issue]}</Text>}
    {!paper && !issue && <ActivityIndicator accessibilityLabel={l.loading} color={colors.accent} />}
    {paper && <>
      <Text style={[styles.meta,{color:colors.accent,marginBottom:8}]}>{l[paper.topic]} · {paper.year}</Text>
      <Heading>{paper.title[language]}</Heading>
      <Text style={[styles.body,{color:colors.muted,marginTop:9}]}>{paper.authors}</Text>
      <Text style={[styles.section,{color:colors.ink}]}>{l.summary}</Text>
      <Text selectable style={[styles.body,{color:colors.ink}]}>{paper.summary[language]}</Text>
      <Text selectable style={[styles.body,{color:colors.muted,marginVertical:18}]}>{l.doi} · {paper.doi}</Text>
      <View style={styles.actions}>
        <Button active onPress={() => { void Linking.openURL(doiUrl(paper)).catch(()=>setIssue('unavailable')); }}>{l.source}</Button>
        <Button onPress={() => toggle(paper)}>{saved?l.remove:l.add}</Button>
      </View>
    </>}
  </ScrollView>;
}
