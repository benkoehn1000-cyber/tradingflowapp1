import * as React from "react";
import { Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface ReauthenticationEmailProps {
  token: string;
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <BrandedEmail preview="Dein Trading Flow Bestätigungscode">
    <Text style={styles.heading}>Identität bestätigen</Text>
    <Text style={styles.paragraph}>
      Gib diesen 8-stelligen Code in der App ein, um deine Identität zu
      bestätigen.
    </Text>
    <Text style={styles.codeLabel}>Code</Text>
    <Text style={styles.codeBox}>{token}</Text>
    <Text style={styles.small}>
      Der Code läuft in wenigen Minuten ab. Wenn du diese Aktion nicht
      ausgelöst hast, ignoriere diese E-Mail.
    </Text>
  </BrandedEmail>
);

export default ReauthenticationEmail;
