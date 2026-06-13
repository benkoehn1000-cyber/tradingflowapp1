import * as React from "react";
import { Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface ReauthenticationEmailProps {
  token: string;
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <BrandedEmail preview="Dein Bestätigungscode">
    <Text style={styles.heading}>Identität bestätigen</Text>
    <Text style={styles.paragraph}>
      Verwende diesen 6-stelligen Code, um deine Identität zu bestätigen:
    </Text>
    <Text style={styles.codeBox}>{token}</Text>
    <Text style={styles.small}>
      Dieser Code läuft in wenigen Minuten ab. Wenn du diese Aktion nicht
      ausgelöst hast, ignoriere diese E-Mail.
    </Text>
  </BrandedEmail>
);

export default ReauthenticationEmail;
