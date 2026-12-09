import { Text } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { SITE_URL } from './api';
import { PRIVACIDADE, PRIVACIDADE_ATUALIZADA } from './texts';
import { colors, font } from './theme';
import { Button, Card, Screen } from './ui';

export default function PrivacyScreen() {
  return (
    <Screen>
      <Text style={[font.title, { marginBottom: 6 }]}>Política de privacidade</Text>
      <Text style={[font.small, { marginBottom: 16 }]}>Atualizada em {PRIVACIDADE_ATUALIZADA}</Text>
      {PRIVACIDADE.map(([t, body]) => (
        <Card key={t} title={t}>
          <Text style={[font.body, { color: colors.muted }]}>{body}</Text>
        </Card>
      ))}
      <Button title="Abrir no site" variant="outline" icon="open-outline" onPress={() => WebBrowser.openBrowserAsync(SITE_URL + '/privacidade.html')} />
    </Screen>
  );
}
