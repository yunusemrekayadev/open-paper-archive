import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { type Issue } from '../domain/papers';
import { Button, Heading, styles } from '../presentation/components';
import { useAppearance, useArchive } from '../presentation/runtime';

export default function SettingsScreen() {
  const { l, language, colors } = useAppearance();
  const { theme, demo, key, connect, disconnect, preferences } = useArchive((state)=>state);
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);

  async function changeAccess() {
    setBusy(true);
    setIssue(null);
    try {
      if (key) await disconnect();
      else {
        const result = await connect(secret);
        setIssue(result);
        if (!result) setSecret('');
      }
    } catch { setIssue('unavailable'); }
    finally { setBusy(false); }
  }
  return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Heading>{l.settings}</Heading>
    <Text style={[styles.section,{color:colors.ink}]}>{l.locale}</Text>
    <View style={styles.actions}>
      <Button active={language==='en'} onPress={() => { void preferences('en',theme).catch(()=>setIssue('unavailable')); }}>English</Button>
      <Button active={language==='tr'} onPress={() => { void preferences('tr',theme).catch(()=>setIssue('unavailable')); }}>Türkçe</Button>
    </View>
    <Text style={[styles.section,{color:colors.ink}]}>{l.theme}</Text>
    <View style={styles.actions}>{(['system','light','dark'] as const).map((item) =>
      <Button key={item} active={theme===item}
        onPress={() => { void preferences(language,item).catch(()=>setIssue('unavailable')); }}>{l[item]}</Button>)}</View>
    <Text style={[styles.section,{color:colors.ink}]}>{l.access}</Text>
    {demo ? <Text style={[styles.body,{color:colors.muted}]}>{l.demoHelp}</Text> :
      <>
        {key ? <Text testID="connected" style={[styles.body,{color:colors.ink}]}>{l.connected}</Text> :
          <TextInput accessibilityLabel={l.key} placeholder={l.key} placeholderTextColor={colors.muted}
            testID="archive-key" autoCapitalize="none" autoCorrect={false} secureTextEntry
            value={secret} onChangeText={setSecret} maxLength={64}
            style={[styles.input,{color:colors.ink,backgroundColor:colors.card,borderColor:colors.line}]} />}
        <View style={[styles.actions,{marginTop:10}]}><Button active disabled={busy} testID="connect"
          onPress={() => { void changeAccess(); }}>{key?l.disconnect:l.connect}</Button></View>
      </>}
    {issue && <Text accessibilityRole="alert" style={[styles.body,{color:colors.accent}]}>{l[issue]}</Text>}
  </ScrollView>;
}
