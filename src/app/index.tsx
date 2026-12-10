import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TextInput, View } from 'react-native';
import { topics } from '../domain/papers';
import { Button, Heading, PaperCard, styles } from '../presentation/components';
import { useAppearance, useArchive } from '../presentation/runtime';

export default function SearchScreen() {
  const { colors, l } = useAppearance();
  const { query, page, loading, issue, cached, demo, started, search } = useArchive((state) => state);
  const [term, setTerm] = useState('');
  const [year, setYear] = useState('');
  function submit() { void search({ term, year: year.trim() ? Number(year) : null }); }
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <View style={[styles.actions, { marginBottom: 17 }]}>
      <Button onPress={() => router.push('/saved')} testID="reading-list">{l.saved}</Button>
      <Button onPress={() => router.push('/settings')} testID="settings">{l.settings}</Button>
    </View>
    <View style={{ backgroundColor: colors.faint, padding: 17, borderRadius: 18, marginBottom: 15 }}>
      <Heading>{l.heading}</Heading>
      <Text style={[styles.body, { color:colors.muted, marginTop:4 }]}>{l.description}</Text>
      {demo && <Text style={[styles.meta, { color: colors.accent, marginTop: 10 }]}>{l.demo}</Text>}
    </View>
    <TextInput accessibilityLabel={l.placeholder} placeholder={l.placeholder} placeholderTextColor={colors.muted}
      testID="search-term" autoCorrect={false} maxLength={120} value={term} onChangeText={setTerm}
      returnKeyType="search" onSubmitEditing={submit} style={[styles.input, { color:colors.ink,
        backgroundColor:colors.card,borderColor:colors.line }]} />
    <View style={[styles.actions, { marginTop:9 }]}>
      <TextInput accessibilityLabel={l.year} placeholder={l.year} testID="search-year" placeholderTextColor={colors.muted}
        value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4}
        style={[styles.input,{ flex:1,minWidth:130,color:colors.ink,backgroundColor:colors.card,borderColor:colors.line }]} />
      <Button onPress={submit} testID="submit-search" active>{l.submit}</Button>
    </View>
    <View style={[styles.actions, { marginTop:11 }]}>
      {(['', ...topics] as const).map((topic) =>
        <Button key={topic} testID={'topic-' + (topic || 'all')} active={query.topic===topic}
          onPress={() => { void search({ topic, term, year:year.trim() ? Number(year) : null }); }}>
          {topic ? l[topic] : l.all}
        </Button>)}
    </View>
    <Text accessibilityRole="header" style={[styles.section,{color:colors.ink}]}>
      {l.results}{page ? ' · ' + page.total : ''}
    </Text>
    {(!started || loading) && <ActivityIndicator accessibilityLabel={l.loading} color={colors.accent} />}
    {cached && <Text accessibilityLiveRegion="polite" style={[styles.notice,{color:colors.ink,backgroundColor:colors.soft}]}>
      {l.offlineNote}
    </Text>}
    {issue && <View style={[styles.notice,{backgroundColor:colors.soft}]}>
      <Text accessibilityRole="alert" style={[styles.body,{color:colors.ink}]}>{l[issue]}</Text>
      {issue==='unauthorized'
        ? <Button onPress={() => router.push('/settings')}>{l.settings}</Button>
        : <Button onPress={submit}>{l.tryAgain}</Button>}
    </View>}
    {page?.items.length===0 && <Text style={[styles.body,{color:colors.muted}]}>{l.empty}</Text>}
    {page?.items.map((paper) => <PaperCard key={paper.id} paper={paper}
      open={(id) => router.push({ pathname:'/paper/[id]',params:{id} })} />)}
    {page && page.total>page.size && <View style={styles.actions}>
      <Button disabled={page.page<=1} onPress={() => { void search({page:page.page-1}); }}>{l.previous}</Button>
      <Text style={{color:colors.muted}}>{page.page} / {Math.min(50,Math.ceil(page.total/page.size))}</Text>
      <Button disabled={page.page*page.size>=page.total||page.page>=50} testID="next-page"
        onPress={() => { void search({page:page.page+1}); }}>{l.next}</Button>
    </View>}
  </ScrollView>;
}
