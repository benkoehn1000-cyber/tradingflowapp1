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

export const SignupEmail = ({ token }: SignupEmailProps) => (
  <BrandedEmail preview="Bestätige deine E-Mail-Adresse für Trading Flow">
    <Text style={styles.heading}>Willkommen bei Trading Flow</Text>
    <Text style={styles.paragraph}>
      Gib diesen 8-stelligen Code in der App ein, um dein Konto zu aktivieren.
    </Text>
    {token ? (
      <>
        <Text style={styles.codeLabel}>Code</Text>
        <Text style={styles.codeBox}>{token}</Text>
      </>
    ) : null}
    <Text style={styles.small}>
      Wenn du dich nicht registriert hast, kannst du diese Nachricht ignorieren.
    </Text>
  </BrandedEmail>
);

export default SignupEmail;
