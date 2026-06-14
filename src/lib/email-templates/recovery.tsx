import * as React from "react";
import { Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface RecoveryEmailProps {
  siteName: string;
  confirmationUrl?: string;
  token?: string;
}

export const RecoveryEmail = ({ token }: RecoveryEmailProps) => (
  <BrandedEmail preview="Passwort zurücksetzen für Trading Flow">
    <Text style={styles.heading}>Passwort zurücksetzen</Text>
    <Text style={styles.paragraph}>
      Gib diesen 8-stelligen Code in der App ein, um dein Passwort
      zurückzusetzen.
    </Text>
    {token ? (
      <>
        <Text style={styles.codeLabel}>Code</Text>
        <Text style={styles.codeBox}>{token}</Text>
      </>
    ) : null}
    <Text style={styles.small}>
      Wenn du das nicht angefordert hast, ignoriere diese E-Mail — dein Passwort
      wird nicht geändert.
    </Text>
  </BrandedEmail>
);

export default RecoveryEmail;
