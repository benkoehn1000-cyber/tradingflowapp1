import * as React from "react";
import { Button, Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface RecoveryEmailProps {
  siteName: string;
  confirmationUrl: string;
  token?: string;
}

export const RecoveryEmail = ({ confirmationUrl, token }: RecoveryEmailProps) => (
  <BrandedEmail preview="Passwort zurücksetzen für Trading Flow">
    <Text style={styles.heading}>Passwort zurücksetzen</Text>
    <Text style={styles.paragraph}>
      Wir haben eine Anfrage zum Zurücksetzen deines Passworts erhalten. Gib den
      folgenden 6-stelligen Code in der App ein, um fortzufahren.
    </Text>
    {token ? <Text style={styles.codeBox}>{token}</Text> : null}
    <Text style={styles.paragraph}>Oder klicke auf den Button:</Text>
    <Button href={confirmationUrl} style={styles.button}>
      Neues Passwort wählen
    </Button>
    <Text style={styles.small}>
      Wenn du diese Anfrage nicht gestellt hast, kannst du diese E-Mail ignorieren —
      dein Passwort wird nicht geändert.
    </Text>
  </BrandedEmail>
);

export default RecoveryEmail;
