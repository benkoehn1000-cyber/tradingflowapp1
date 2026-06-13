import * as React from "react";
import { Button, Text } from "@react-email/components";
import type { BrandedEmailProps } from "./_layout";
import { BrandedEmail, styles } from "./_layout";

interface SignupEmailProps {
  siteName: string;
  siteUrl: string;
  recipient: string;
  confirmationUrl: string;
  token?: string;
}

export const SignupEmail = ({ recipient, confirmationUrl, token }: SignupEmailProps) => (
  <BrandedEmail preview="Bestätige deine E-Mail-Adresse für Trading Flow">
    <Text style={styles.heading}>Willkommen bei Trading Flow</Text>
    <Text style={styles.paragraph}>
      Bestätige deine E-Mail-Adresse <strong style={{ color: "#fff" }}>{recipient}</strong>,
      um dein Konto zu aktivieren.
    </Text>
    {token ? (
      <>
        <Text style={{ ...styles.paragraph, margin: "0 0 12px" }}>Dein 6-stelliger Code:</Text>
        <Text style={styles.codeBox}>{token}</Text>
        <Text style={styles.paragraph}>Oder klicke auf den Button unten:</Text>
      </>
    ) : null}
    <Button href={confirmationUrl} style={styles.button}>
      E-Mail bestätigen
    </Button>
    <Text style={styles.small}>
      Wenn du dich nicht registriert hast, kannst du diese Nachricht ignorieren.
    </Text>
  </BrandedEmail>
);

export default SignupEmail;
export type { BrandedEmailProps };
