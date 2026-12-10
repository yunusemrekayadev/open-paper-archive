import { router } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { Heading, PaperCard, styles } from '../presentation/components';
import { useAppearance, useArchive } from '../presentation/runtime';

export default function SavedScreen() {
  const saved = useArchive((state) => state.saved);
  const { colors, l } = useAppearance();
  return <ScrollView contentContainerStyle={styles.content}>
    <Heading style={{marginBottom:18}}>{l.saved}</Heading>
    {saved.length === 0 && <Text style={[styles.body,{color:colors.muted}]}>{l.noSaved}</Text>}
    {saved.map((paper) => <PaperCard paper={paper} key={paper.id}
      open={(id) => router.push({pathname:'/paper/[id]',params:{id}})} />)}
  </ScrollView>;
}
