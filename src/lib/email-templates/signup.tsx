import * as React from "react";
import { Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface SignupEmailProps {
  siteName: string;
  siteUrl: string;
  recipient: string;
  confirmationUrl?: string;
  token?: string;
}

export const SignupEmail = ({ recipient, token }: SignupEmailProps) => (
  <BrandedEmail preview="Bestätige deine E-Mail-Adresse für Trading Flow">
    <Text style={styles.heading}>Willkommen bei Trading Flow</Text>
    <Text style={styles.paragraph}>
      Bestätige deine E-Mail-Adresse <strong style={{ color: "#fff" }}>{recipient}</strong>,
      um dein Konto zu aktivieren. Gib dazu den folgenden 6-stelligen Code in
      der App ein:
    </Text>
    {token ? <Text style={styles.codeBox}>{token}</Text> : null}
    <Text style={styles.small}>
      Wenn du dich nicht registriert hast, kannst du diese Nachricht
      ignorieren.
    </Text>
  </BrandedEmail>
);

export default SignupEmail;
